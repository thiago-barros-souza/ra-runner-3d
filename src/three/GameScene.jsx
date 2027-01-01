import React, { memo, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { getPhase } from '../game/config.js';
import { SkyDome } from './SkyDome.jsx';
import { Environment } from './Environment.jsx';
import { Character } from './Character.jsx';
import { Obstacles } from './Obstacles.jsx';
import { Particles } from './Particles.jsx';

function GameLoop({ engine }) {
  useFrame((_, delta) => {
    engine.update(delta);
  });
  return null;
}

function CameraRig({ engine }) {
  const { camera } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const shake = engine.shake;
    const sx = shake > 0 ? Math.sin(t * 73) * 0.16 * shake : 0;
    const sy = shake > 0 ? Math.cos(t * 61) * 0.12 * shake : 0;

    camera.position.set(engine.x * 0.32 + sx, 3.35 + engine.jumpY * 0.1 + sy, 7.4);
    camera.lookAt(engine.x * 0.24, 1.5 + engine.jumpY * 0.22, -7);
  });
  return null;
}

function SceneContent({ engine, theme }) {
  return (
    <>
      <SkyDome theme={theme} />
      <fog attach="fog" args={[theme.fog, 26, 96]} />

      <hemisphereLight args={[theme.skyBottom, theme.ground, 1.35]} />
      <directionalLight position={[8, 16, 8]} intensity={1.7} color="#fff4e0" />
      <ambientLight intensity={0.22} />

      <Environment theme={theme} engine={engine} />
      <Obstacles engine={engine} />
      <Character engine={engine} />
      <Particles engine={engine} />

      <CameraRig engine={engine} />
      <GameLoop engine={engine} />
    </>
  );
}

/**
 * Cena 3D. Só re-renderiza quando a fase muda (cenário/paleta);
 * posições e animações são atualizadas por frame via useFrame.
 */
export function GameScene({ engine }) {
  const phase = useSyncExternalStore(
    engine.subscribe,
    () => engine.phase,
    () => engine.phase,
  );
  const theme = getPhase(phase);

  return (
    <Canvas
      className="game-canvas"
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 58, near: 0.1, far: 260, position: [0, 3.35, 7.4] }}
    >
      <SceneContent engine={engine} theme={theme} />
    </Canvas>
  );
}

export default memo(GameScene);
