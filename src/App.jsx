import React, { memo, useEffect } from 'react';
import { useEngine, useGame } from './contexts/gameContext.jsx';
import { usePoseDetection } from './hooks/usePoseDetection.js';
import { useTouchMode } from './hooks/useTouchMode.js';
import { StartScreen } from './components/StartScreen.jsx';
import { Hud } from './components/Hud.jsx';
import { TouchControls } from './components/TouchControls.jsx';
import { PauseOverlay } from './components/PauseOverlay.jsx';
import { GameOverScreen } from './components/GameOverScreen.jsx';
import GameScene from './three/GameScene.jsx';

const KEY_ACTIONS = {
  ArrowUp: 'jump',
  w: 'jump',
  W: 'jump',
  ' ': 'jump',
  Spacebar: 'jump',
  ArrowDown: 'duck',
  s: 'duck',
  S: 'duck',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  k: 'kick',
  K: 'kick',
  x: 'kick',
  X: 'kick',
  j: 'punch',
  J: 'punch',
  z: 'punch',
  Z: 'punch',
};

const GameView = memo(function GameView({ pose, touch }) {
  const engine = useEngine();
  return (
    <div className="game-view">
      <GameScene engine={engine} />
      <Hud pose={pose} touch={touch} />
      {touch && <TouchControls pose={pose} />}
      <PauseOverlay touch={touch} />
      <GameOverScreen touch={touch} />
    </div>
  );
});

function CameraPreview({ pose, inGame }) {
  const visible =
    pose.status === 'ready' || pose.status === 'loading' || pose.status === 'requesting';
  let label = 'Ligando a câmera…';
  if (pose.status === 'ready') {
    if (!pose.detected) label = 'Aguardando jogador…';
    else if (!pose.calibrated) label = 'Calibrando posição…';
    else label = 'Você está sendo detectado';
  }

  return (
    <div
      className={`camera-preview ${inGame ? 'camera-preview--mini' : 'camera-preview--start'}`}
      data-visible={visible}
      aria-hidden={!visible}
    >
      <div className="camera-preview__frame">
        <video ref={pose.videoRef} className="camera-preview__video" playsInline muted autoPlay />
        <canvas
          ref={pose.overlayRef}
          className="camera-preview__overlay"
          width={320}
          height={240}
        />
      </div>
      <div className="camera-preview__label">
        <span
          className={`dot ${pose.status === 'ready' && pose.detected && pose.calibrated ? 'dot--ok' : ''}`}
        />
        {label}
      </div>
    </div>
  );
}

export default function App() {
  const engine = useEngine();
  const snapshot = useGame();
  const touch = useTouchMode();
  const pose = usePoseDetection({
    onGesture: (action) => engine.input(action),
    // Postura contínua do corpo: espelha a posição lateral e a inclinação
    onPosture: (posture) => engine.setBodyInput(posture),
  });
  const inGame = snapshot.status !== 'idle';

  // Diagnóstico para testes automatizados em desenvolvimento
  useEffect(() => {
    if (import.meta.env.DEV) window.__RA_POSE_DEBUG__ = pose.getDebugInfo;
  }, [pose]);

  // Controles por teclado (alternativa aos gestos e atalhos de pausa/menu)
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable)
        return;

      const status = engine.status;
      const action = KEY_ACTIONS[event.key];

      if (action && status === 'playing') {
        event.preventDefault();
        engine.input(action);
        return;
      }

      if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
        if (status === 'playing' || status === 'countdown' || status === 'paused') {
          event.preventDefault();
          engine.togglePause();
        }
        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        if (status === 'gameover' || status === 'victory') {
          event.preventDefault();
          engine.restart();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine]);

  // Pausa automática ao trocar de aba
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && (engine.status === 'playing' || engine.status === 'countdown')) {
        engine.pause();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [engine]);

  return (
    <div className={`app ${touch ? 'app--touch' : ''}`} data-touch={touch ? 'true' : 'false'}>
      <CameraPreview pose={pose} inGame={inGame} />
      {inGame ? <GameView pose={pose} touch={touch} /> : <StartScreen pose={pose} touch={touch} />}
    </div>
  );
}
