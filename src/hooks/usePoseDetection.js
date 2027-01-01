import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { createGestureDetector, drawSkeleton } from '../game/gestures.js';
import { unlockAudio } from '../game/sfx.js';

const BASE_URL = import.meta.env.BASE_URL || '/';
const MODEL_PATH = `${BASE_URL}models/pose_landmarker_lite.task`;
const WASM_PATH = `${BASE_URL}mediapipe/wasm`;

function describeCameraError(err) {
  const name = err?.name || '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Permissão da câmera negada. Libere o acesso nas configurações do navegador e tente novamente — ou jogue pelos controles na tela.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Nenhuma câmera foi encontrada neste dispositivo. Conecte uma webcam ou jogue pelos controles na tela.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'A câmera está sendo usada por outro aplicativo. Feche-o e tente novamente.';
    case 'OverconstrainedError':
      return 'A câmera não suporta a configuração solicitada. Tente novamente.';
    case 'SecurityError':
      return 'O navegador bloqueou a câmera. Use localhost ou HTTPS para acessar a webcam.';
    default:
      return `Não foi possível acessar a câmera: ${err?.message || 'erro desconhecido'}`;
  }
}

/**
 * Acesso à webcam + detecção de pose (MediaPipe PoseLandmarker, 100% no navegador).
 * O <video> e o <canvas> de overlay ficam sempre montados no App e são
 * referenciados por videoRef / overlayRef.
 */
export function usePoseDetection({ onGesture, onPosture, enabled = true } = {}) {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const detectorRef = useRef(null);
  const rafRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const lastDetectAtRef = useRef(0);
  const nextDetectAtRef = useRef(0);
  const landmarksRef = useRef(null);
  const detectedRef = useRef(false);
  const calibratedRef = useRef(false);
  const errorCountRef = useRef(0);
  const onGestureRef = useRef(onGesture);
  const onPostureRef = useRef(onPosture);
  const activeRef = useRef(false);
  const statsRef = useRef({ detects: 0, hits: 0, misses: 0, lastCost: 0 });
  const lostSinceRef = useRef(0);

  const [status, setStatus] = useState('idle'); // idle | requesting | loading | ready | error
  const [error, setError] = useState(null);
  const [detected, setDetected] = useState(false);
  const [calibrated, setCalibrated] = useState(false);

  onGestureRef.current = onGesture;
  onPostureRef.current = onPosture;

  if (!detectorRef.current) {
    detectorRef.current = createGestureDetector();
  }

  const setDetectedBoth = useCallback((value) => {
    if (detectedRef.current === value) return;
    detectedRef.current = value;
    setDetected(value);
  }, []);

  const setCalibratedBoth = useCallback((value) => {
    if (calibratedRef.current === value) return;
    calibratedRef.current = value;
    setCalibrated(value);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const releaseCamera = useCallback(() => {
    stopLoop();
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        /* ignora */
      }
      video.srcObject = null;
    }
    landmarksRef.current = null;
    lostSinceRef.current = 0;
    onPostureRef.current?.({ offsetX: 0, lean: 0 });
    const ctx = overlayRef.current?.getContext('2d');
    if (ctx && overlayRef.current)
      ctx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    setDetectedBoth(false);
    setCalibratedBoth(false);
  }, [setCalibratedBoth, setDetectedBoth, stopLoop]);

  const drawOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    drawSkeleton(ctx, landmarksRef.current, canvas.width, canvas.height);
  }, []);

  const loop = useCallback(() => {
    if (!activeRef.current) return;
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker) return;

    if (video.readyState >= 2 && video.videoWidth > 0) {
      const now = performance.now();
      // Throttle adaptativo: se a inferência for cara (máquinas fracas), roda menos
      // vezes por segundo para não travar o loop de renderização do jogo.
      if (now >= nextDetectAtRef.current && video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        const startedAt = now;
        let detectCost = 0;
        try {
          const result = landmarker.detectForVideo(video, startedAt);
          errorCountRef.current = 0;
          statsRef.current.detects += 1;
          const lm = result?.landmarks?.[0] ?? null;
          const world = result?.worldLandmarks?.[0] ?? null;
          if (lm) {
            statsRef.current.hits += 1;
            lostSinceRef.current = 0;
            landmarksRef.current = lm;
            const actions = detectorRef.current.update(lm, world, now);
            for (const action of actions) onGestureRef.current?.(action);
            // Postura contínua (posição/inclinação do corpo) para o personagem espelhar
            onPostureRef.current?.(detectorRef.current.getPosture());
            setDetectedBoth(true);
            setCalibratedBoth(detectorRef.current.isCalibrated());
          } else {
            statsRef.current.misses += 1;
            landmarksRef.current = null;
            // Falhas de 1–2 frames são comuns (oclusão, movimento rápido). Só
            // mostramos "sem jogador" e recomeçamos a calibração se a perda
            // persistir, para não invalidar a pose a cada tremida.
            if (!lostSinceRef.current) lostSinceRef.current = now;
            const lostMs = now - lostSinceRef.current;
            if (lostMs > 400) setDetectedBoth(false);
            if (lostMs > 1800) {
              const hadCalibration = detectorRef.current.isCalibrated();
              detectorRef.current.reset();
              setCalibratedBoth(false);
              if (hadCalibration) onPostureRef.current?.({ offsetX: 0, lean: 0 });
            }
          }
        } catch (err) {
          errorCountRef.current += 1;
          if (errorCountRef.current > 12) {
            activeRef.current = false;
            setError('Falha ao processar a detecção de pose. Tente recarregar a página.');
            setStatus('error');
            return;
          }
        }
        detectCost = performance.now() - startedAt;
        statsRef.current.lastCost = detectCost;
        // Em GPUs normais o custo é ~5-15ms e o intervalo mínimo (28ms) domina (~30fps).
        nextDetectAtRef.current = performance.now() + Math.max(28, detectCost * 1.15);
      }
    }

    drawOverlay();
    rafRef.current = requestAnimationFrame(loop);
  }, [drawOverlay, setCalibratedBoth, setDetectedBoth]);

  const start = useCallback(async () => {
    if (activeRef.current || status === 'requesting' || status === 'loading') return;
    unlockAudio();
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Seu navegador não suporta acesso à câmera (ou a página não está em localhost/HTTPS). Use os controles na tela ou o teclado.',
      );
      setStatus('error');
      return;
    }

    setStatus('requesting');
    let stream = null;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
      } catch (firstErr) {
        if (
          firstErr?.name === 'OverconstrainedError' ||
          firstErr?.name === 'ConstraintNotSatisfiedError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw firstErr;
        }
      }
    } catch (err) {
      setError(describeCameraError(err));
      setStatus('error');
      return;
    }

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) {
      releaseCamera();
      setError('Elemento de vídeo indisponível.');
      setStatus('error');
      return;
    }

    try {
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
    } catch {
      /* alguns navegadores só tocam após o primeiro frame; o loop aguarda readyState */
    }

    setStatus('loading');
    try {
      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
        const common = {
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        };
        try {
          landmarkerRef.current = await PoseLandmarker.createFromOptions(vision, {
            ...common,
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
          });
        } catch {
          // Fallback para CPU (GPUs sem WebGL2 / drivers problemáticos)
          landmarkerRef.current = await PoseLandmarker.createFromOptions(vision, {
            ...common,
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
          });
        }
      }
    } catch (err) {
      releaseCamera();
      setError(
        'Não foi possível carregar o detector de pose. Verifique sua conexão e recarregue a página.',
      );
      setStatus('error');
      return;
    }

    // Se o usuário cancelou/desmontou durante o carregamento
    if (!streamRef.current || !videoRef.current) {
      setStatus('idle');
      return;
    }

    const canvas = overlayRef.current;
    if (canvas) {
      canvas.width = 320;
      canvas.height = 240;
    }

    detectorRef.current.reset();
    lastVideoTimeRef.current = -1;
    nextDetectAtRef.current = 0;
    errorCountRef.current = 0;
    lostSinceRef.current = 0;
    statsRef.current = { detects: 0, hits: 0, misses: 0, lastCost: 0 };
    activeRef.current = true;
    setStatus('ready');
    rafRef.current = requestAnimationFrame(loop);
  }, [loop, releaseCamera, status]);

  const stop = useCallback(() => {
    activeRef.current = false;
    releaseCamera();
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {
        /* ignora */
      }
      landmarkerRef.current = null;
    }
    detectorRef.current?.reset();
    setStatus('idle');
    setError(null);
  }, [releaseCamera]);

  // Limpeza ao desmontar
  useEffect(() => {
    return () => {
      activeRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop();
      }
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch {
          /* ignora */
        }
      }
    };
  }, []);

  // Pausa a inferência quando a aba fica oculta (economiza CPU)
  useEffect(() => {
    if (!enabled) return undefined;
    const onVisibility = () => {
      if (document.hidden) {
        activeRef.current = false;
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      } else if (status === 'ready' && landmarkerRef.current && !activeRef.current) {
        activeRef.current = true;
        lastVideoTimeRef.current = -1;
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [enabled, loop, status]);

  const getDebugInfo = useCallback(
    () => ({
      ...statsRef.current,
      calibrated: detectorRef.current?.isCalibrated() ?? false,
      posture: detectorRef.current?.getPosture() ?? { offsetX: 0, lean: 0 },
      active: activeRef.current,
      videoTime: videoRef.current?.currentTime ?? -1,
      videoSize: [videoRef.current?.videoWidth ?? 0, videoRef.current?.videoHeight ?? 0],
    }),
    [],
  );

  return {
    videoRef,
    overlayRef,
    status,
    error,
    detected,
    calibrated,
    start,
    stop,
    getDebugInfo,
  };
}
