// Reconhecimento de gestos a partir dos 33 landmarks do MediaPipe Pose.
// Função pura e testável: recebe landmarks normalizados + world landmarks e o
// timestamp (ms), e devolve uma lista de ações ('jump' | 'duck' | 'kick' |
// 'punch'). A posição/inclinação do corpo (faixa e inclinação do personagem)
// é contínua e fica disponível em getPosture() => { offsetX, lean }.
//
// Convenção de coordenadas: x cresce para a direita da imagem CRUA da webcam.
// Como a câmera fica de frente para o jogador, o lado esquerdo do jogador
// aparece com x MAIOR na imagem crua (e é exibido à esquerda no preview
// espelhado). Por isso offsetX > 0 => corpo deslocado para a esquerda do
// jogador (e lean > 0 => inclinado para a esquerda do jogador).

export const LM = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
};

export const DEFAULT_GESTURE_OPTIONS = {
  calibrationFrames: 8,
  jumpCooldown: 650,
  duckCooldown: 420,
  kickCooldown: 550,
  punchCooldown: 550,
  // limiares relativos à largura dos ombros (sw) para se adaptar à distância da câmera
  laneReleaseScale: 0.2, // zona morta para a linha de base "andar" devagar com o jogador
  laneMinRelease: 0.035,
  // postura contínua (espelho do corpo)
  offsetSmoothing: 0.07, // constante de tempo (s) do deslocamento lateral
  leanSmoothing: 0.1, // constante de tempo (s) da inclinação do tronco
  leanDeadzone: 0.03, // radianos de folga para não tremer parado
  leanGain: 2.4, // ganho que converte radianos em [-1, 1]
  duckDropScale: 0.34,
  duckMinDrop: 0.075,
  neckCompressRatio: 0.55,
  punchDepthNorm: 0.085,
  punchDepthWorld: 0.13,
};

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createGestureDetector(options = {}) {
  const cfg = { ...DEFAULT_GESTURE_OPTIONS, ...options };

  let calibrated = false;
  let calibFrames = 0;
  let calibSumX = 0;
  let calibSumNoseY = 0;
  let calibSumShoulderY = 0;
  let calibSumTilt = 0;

  let baseX = 0;
  let baseNoseY = 0;
  let baseShoulderY = 0;
  let baseTilt = 0;

  // Postura contínua (suavizada): offset lateral normalizado pela largura dos
  // ombros e inclinação do tronco já convertida em [-1, 1].
  let postureOffset = 0;
  let postureTilt = 0;
  let postureLean = 0;
  let lastUpdateAt = null;

  let ducking = false;
  let duckReadyAt = 0;
  let jumpArmed = true;
  let jumpReadyAt = 0;
  let kickArmed = true;
  let kickReadyAt = 0;
  let punchArmed = true;
  let punchReadyAt = 0;

  function reset() {
    calibrated = false;
    calibFrames = 0;
    calibSumX = 0;
    calibSumNoseY = 0;
    calibSumShoulderY = 0;
    calibSumTilt = 0;
    baseX = 0;
    baseNoseY = 0;
    baseShoulderY = 0;
    baseTilt = 0;
    postureOffset = 0;
    postureTilt = 0;
    postureLean = 0;
    lastUpdateAt = null;
    ducking = false;
    duckReadyAt = 0;
    jumpArmed = true;
    jumpReadyAt = 0;
    kickArmed = true;
    kickReadyAt = 0;
    punchArmed = true;
    punchReadyAt = 0;
  }

  function isVisible(lm, threshold = 0.35) {
    return (lm.visibility ?? 1) >= threshold;
  }

  /**
   * @param {Array} landmarks 33 landmarks normalizados ({x,y,z,visibility})
   * @param {Array|null} world 33 world landmarks em metros (opcional)
   * @param {number} now timestamp em ms
   * @returns {string[]} ações detectadas neste frame (jump | duck | kick | punch)
   */
  function update(landmarks, world, now) {
    if (!landmarks || landmarks.length < 29) return [];
    const actions = [];

    const nose = landmarks[LM.NOSE];
    const sL = landmarks[LM.L_SHOULDER];
    const sR = landmarks[LM.R_SHOULDER];
    const hL = landmarks[LM.L_HIP];
    const hR = landmarks[LM.R_HIP];
    if (!nose || !sL || !sR || !hL || !hR) return [];

    const shoulderMidX = (sL.x + sR.x) / 2;
    const shoulderMidY = (sL.y + sR.y) / 2;
    const hipMidX = (hL.x + hR.x) / 2;
    const hipMidY = (hL.y + hR.y) / 2;
    // Centro do tronco: média de ombros e quadris (mais estável que só ombros)
    const torsoX = shoulderMidX * 0.6 + hipMidX * 0.4;
    const sw = clamp(Math.abs(sR.x - sL.x), 0.12, 0.55);
    // Inclinação do tronco: ângulo entre a linha dos quadris e a dos ombros.
    // > 0 quando os ombros vão para o lado esquerdo do jogador (x maior na imagem crua).
    const torsoHeight = Math.max(0.05, hipMidY - shoulderMidY);
    const tilt = Math.atan2(shoulderMidX - hipMidX, torsoHeight);

    const dt = lastUpdateAt === null ? 0 : clamp((now - lastUpdateAt) / 1000, 0.001, 0.25);
    lastUpdateAt = now;

    // --- Calibração inicial (jogador parado, em pé, de frente) ---
    if (!calibrated) {
      calibFrames += 1;
      calibSumX += torsoX;
      calibSumNoseY += nose.y;
      calibSumShoulderY += shoulderMidY;
      calibSumTilt += tilt;
      if (calibFrames >= cfg.calibrationFrames) {
        baseX = calibSumX / calibFrames;
        baseNoseY = calibSumNoseY / calibFrames;
        baseShoulderY = calibSumShoulderY / calibFrames;
        baseTilt = calibSumTilt / calibFrames;
        postureOffset = 0;
        postureTilt = baseTilt;
        postureLean = 0;
        calibrated = true;
      }
      return actions;
    }

    const dx = torsoX - baseX;
    const noseDrop = nose.y - baseNoseY;

    // --- Postura contínua: posição lateral e inclinação (espelho do corpo) ---
    // A suavização é baseada em tempo para se manter estável mesmo com o
    // throttle adaptativo da inferência (que varia o intervalo entre frames).
    const rawOffset = dx / sw;
    if (dt > 0) {
      postureOffset += (rawOffset - postureOffset) * (1 - Math.exp(-dt / cfg.offsetSmoothing));
      postureTilt += (tilt - postureTilt) * (1 - Math.exp(-dt / cfg.leanSmoothing));
    }
    const leanDelta = postureTilt - baseTilt;
    if (Math.abs(leanDelta) <= cfg.leanDeadzone) {
      postureLean = 0;
    } else {
      const excess = Math.abs(leanDelta) - cfg.leanDeadzone;
      postureLean = Math.sign(leanDelta) * clamp(excess * cfg.leanGain, 0, 1);
    }
    const baseNeckGap = Math.max(0.03, baseShoulderY - baseNoseY);
    const neckGap = shoulderMidY - nose.y;

    // --- Agachar (hold) ---
    const duckThreshold = Math.max(cfg.duckMinDrop, sw * cfg.duckDropScale);
    const isDuck =
      noseDrop > duckThreshold || (neckGap > 0 && neckGap < baseNeckGap * cfg.neckCompressRatio);

    if (isDuck) {
      if (now >= duckReadyAt) {
        actions.push('duck');
        duckReadyAt = now + cfg.duckCooldown;
      }
      ducking = true;
    } else {
      ducking = false;
    }

    // Adaptação lenta da linha de base quando o jogador está na posição neutra
    const releaseThreshold = Math.max(cfg.laneMinRelease, sw * cfg.laneReleaseScale);
    if (!isDuck && Math.abs(noseDrop) < sw * 0.16) {
      baseNoseY += noseDrop * 0.02;
      baseShoulderY += (shoulderMidY - baseShoulderY) * 0.02;
    }
    if (Math.abs(dx) < releaseThreshold) {
      baseX += dx * 0.04;
    }

    // --- Pular: os dois pulsos acima da cabeça (acima do nariz) ---
    const wL = landmarks[LM.L_WRIST];
    const wR = landmarks[LM.R_WRIST];
    const handsUp =
      isVisible(wL, 0.4) && isVisible(wR, 0.4) && wL.y < nose.y - 0.02 && wR.y < nose.y - 0.02;
    if (handsUp) {
      if (jumpArmed && now >= jumpReadyAt) {
        actions.push('jump');
        jumpReadyAt = now + cfg.jumpCooldown;
        jumpArmed = false;
      }
    } else {
      jumpArmed = true;
    }

    // --- Chute: um joelho sobe até a altura do quadril (ou pé acima do joelho) ---
    if (!isDuck) {
      const legs = [
        {
          hip: hL,
          knee: landmarks[LM.L_KNEE],
          ankle: landmarks[LM.L_ANKLE],
          oHip: hR,
          oKnee: landmarks[LM.R_KNEE],
        },
        {
          hip: hR,
          knee: landmarks[LM.R_KNEE],
          ankle: landmarks[LM.R_ANKLE],
          oHip: hL,
          oKnee: landmarks[LM.L_KNEE],
        },
      ];
      let kick = false;
      for (const leg of legs) {
        if (!leg.hip || !leg.knee || !leg.ankle || !leg.oKnee) continue;
        if (!isVisible(leg.knee, 0.3) || !isVisible(leg.ankle, 0.3)) continue;
        // perna de apoio precisa estar esticada (joelho bem abaixo do quadril)
        const supportStanding = leg.oKnee.y > leg.oHip.y + 0.06;
        if (!supportStanding) continue;
        const kneeAtHip = leg.hip.y - leg.knee.y > -0.015;
        const footAboveKnee = leg.ankle.y < leg.knee.y + 0.005;
        if (kneeAtHip || footAboveKnee) {
          kick = true;
          break;
        }
      }
      if (kick) {
        if (kickArmed && now >= kickReadyAt) {
          actions.push('kick');
          kickReadyAt = now + cfg.kickCooldown;
          kickArmed = false;
        }
      } else {
        kickArmed = true;
      }
    }

    // --- Soco: punho empurrado à frente do ombro (aproxima-se da câmera) ---
    const arms = [
      {
        shoulder: sL,
        elbow: landmarks[LM.L_ELBOW],
        wrist: wL,
        worldShoulder: world?.[LM.L_SHOULDER],
        worldWrist: world?.[LM.L_WRIST],
      },
      {
        shoulder: sR,
        elbow: landmarks[LM.R_ELBOW],
        wrist: wR,
        worldShoulder: world?.[LM.R_SHOULDER],
        worldWrist: world?.[LM.R_WRIST],
      },
    ];
    let punch = false;
    for (const arm of arms) {
      if (!arm.wrist || !isVisible(arm.wrist, 0.35)) continue;
      const nearX = Math.abs(arm.wrist.x - arm.shoulder.x) < sw * 0.65;
      const yMin = arm.shoulder.y - sw * 0.42;
      const yMax = arm.shoulder.y + sw * 0.6;
      const nearY = arm.wrist.y > yMin && arm.wrist.y < yMax;
      const depthNorm = arm.wrist.z < arm.shoulder.z - cfg.punchDepthNorm;
      const depthWorld =
        arm.worldWrist && arm.worldShoulder
          ? arm.worldWrist.z < arm.worldShoulder.z - cfg.punchDepthWorld
          : false;
      if (nearX && nearY && (depthNorm || depthWorld)) {
        punch = true;
        break;
      }
    }
    if (punch) {
      if (punchArmed && now >= punchReadyAt) {
        actions.push('punch');
        punchReadyAt = now + cfg.punchCooldown;
        punchArmed = false;
      }
    } else {
      punchArmed = true;
    }

    return actions;
  }

  /** Postura atual (suavizada). Sem calibração, devolve zeros. */
  function getPosture() {
    if (!calibrated) return { offsetX: 0, lean: 0 };
    return { offsetX: postureOffset, lean: postureLean };
  }

  return {
    update,
    reset,
    isCalibrated: () => calibrated,
    getPosture,
    getBaseline: () => ({ x: baseX, noseY: baseNoseY, shoulderY: baseShoulderY, tilt: baseTilt }),
  };
}

// -----------------------------------------------------------------------------
// Desenho do esqueleto sobre o preview (canvas 2D, coordenadas normalizadas)
// -----------------------------------------------------------------------------

const SKELETON_CONNECTIONS = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [0, 2],
  [0, 5],
  [0, 7],
  [0, 8],
];

const KEY_POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export function drawSkeleton(ctx, landmarks, width, height) {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);
  if (!landmarks) return;

  ctx.lineWidth = Math.max(2, width * 0.012);
  ctx.strokeStyle = 'rgba(124, 245, 255, 0.9)';
  ctx.lineCap = 'round';

  ctx.beginPath();
  for (const [a, b] of SKELETON_CONNECTIONS) {
    const p = landmarks[a];
    const q = landmarks[b];
    if (!p || !q) continue;
    if ((p.visibility ?? 1) < 0.3 || (q.visibility ?? 1) < 0.3) continue;
    ctx.moveTo(p.x * width, p.y * height);
    ctx.lineTo(q.x * width, q.y * height);
  }
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  for (const idx of KEY_POINTS) {
    const p = landmarks[idx];
    if (!p || (p.visibility ?? 1) < 0.3) continue;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, Math.max(3, width * 0.016), 0, Math.PI * 2);
    ctx.fill();
  }
}
