import React, { memo, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LANE_WIDTH, OBSTACLE_TYPES } from '../game/config.js';

// -----------------------------------------------------------------------------
// Ícones dos obstáculos (texturas desenhadas em canvas, sem dependências)
// -----------------------------------------------------------------------------

const badgeCache = new Map();

function getBadgeTexture(type) {
  if (badgeCache.has(type)) return badgeCache.get(type);
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const color = OBSTACLE_TYPES[type]?.color || '#ffffff';

  // Fundo circular
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(12, 14, 34, 0.75)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const arrow = (cx, cy, dir) => {
    // dir: -1 cima, 1 baixo
    ctx.beginPath();
    ctx.moveTo(cx, cy + dir * 24);
    ctx.lineTo(cx - 22, cy - dir * 2);
    ctx.lineTo(cx - 8, cy - dir * 2);
    ctx.lineTo(cx - 8, cy - dir * 24);
    ctx.lineTo(cx + 8, cy - dir * 24);
    ctx.lineTo(cx + 8, cy - dir * 2);
    ctx.lineTo(cx + 22, cy - dir * 2);
    ctx.closePath();
    ctx.fill();
  };

  if (type === 'hurdle') {
    arrow(64, 64, -1);
  } else if (type === 'beam') {
    arrow(64, 64, 1);
  } else if (type === 'block') {
    // setas esquerda/direita
    const sideArrow = (cx, dir) => {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 24, 64);
      ctx.lineTo(cx + dir * 4, 42);
      ctx.lineTo(cx + dir * 4, 55);
      ctx.lineTo(cx - dir * 20, 55);
      ctx.lineTo(cx - dir * 20, 73);
      ctx.lineTo(cx + dir * 4, 73);
      ctx.lineTo(cx + dir * 4, 86);
      ctx.closePath();
      ctx.fill();
    };
    sideArrow(46, -1);
    sideArrow(82, 1);
  } else if (type === 'kick') {
    // bota estilizada
    ctx.beginPath();
    ctx.moveTo(50, 30);
    ctx.lineTo(72, 30);
    ctx.lineTo(72, 68);
    ctx.lineTo(96, 76);
    ctx.quadraticCurveTo(102, 92, 86, 96);
    ctx.lineTo(46, 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(12, 14, 34, 0.55)';
    ctx.fillRect(46, 90, 44, 6);
  } else if (type === 'punch') {
    // punho
    ctx.beginPath();
    ctx.roundRect(42, 52, 48, 44, 10);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(51 + i * 10.5, 52, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(42, 76, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 14, 34, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(56, 74);
    ctx.lineTo(84, 74);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  badgeCache.set(type, texture);
  return texture;
}

const BADGE_Y = {
  hurdle: 1.72,
  beam: 2.85,
  block: 2.75,
  kick: 2.0,
  punch: 2.65,
};

// -----------------------------------------------------------------------------
// Geometria de cada obstáculo
// -----------------------------------------------------------------------------

function Hurdle() {
  return (
    <group>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.48, 0]}>
          <boxGeometry args={[0.12, 0.96, 0.14]} />
          <meshLambertMaterial color="#33415c" />
        </mesh>
      ))}
      <mesh position={[0, 0.88, 0]}>
        <boxGeometry args={[1.56, 0.26, 0.16]} />
        <meshLambertMaterial color="#ffb703" />
      </mesh>
      {[-0.46, 0, 0.46].map((x) => (
        <mesh key={x} position={[x, 0.88, 0.005]}>
          <boxGeometry args={[0.18, 0.27, 0.17]} />
          <meshLambertMaterial color="#1b1b1f" />
        </mesh>
      ))}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[1.56, 0.1, 0.1]} />
        <meshLambertMaterial color="#e0a100" />
      </mesh>
    </group>
  );
}

function Beam() {
  return (
    <group>
      {[-1.02, 1.02].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]}>
          <boxGeometry args={[0.15, 2.3, 0.16]} />
          <meshLambertMaterial color="#3d405b" />
        </mesh>
      ))}
      <mesh position={[0, 1.96, 0]}>
        <boxGeometry args={[2.2, 0.5, 0.32]} />
        <meshLambertMaterial color="#ff5d8f" />
      </mesh>
      {[-0.66, 0, 0.66].map((x) => (
        <mesh key={x} position={[x, 1.96, 0.005]}>
          <boxGeometry args={[0.2, 0.51, 0.33]} />
          <meshLambertMaterial color="#ffffff" />
        </mesh>
      ))}
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 1.5, 0]}>
          <boxGeometry args={[0.08, 0.42, 0.08]} />
          <meshLambertMaterial color="#3d405b" />
        </mesh>
      ))}
    </group>
  );
}

function Block() {
  return (
    <group>
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[1.72, 2.1, 0.92]} />
        <meshLambertMaterial color="#8d99ae" />
      </mesh>
      <mesh position={[0, 1.25, 0.47]}>
        <boxGeometry args={[1.3, 1.1, 0.06]} />
        <meshLambertMaterial color="#6c757d" />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[1.75, 0.36, 0.95]} />
        <meshLambertMaterial color="#ffb703" />
      </mesh>
      {[-0.56, 0, 0.56].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]}>
          <boxGeometry args={[0.26, 0.37, 0.96]} />
          <meshLambertMaterial color="#1b1b1f" />
        </mesh>
      ))}
    </group>
  );
}

function KickBarrier() {
  return (
    <group>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.7, 0]}>
          <boxGeometry args={[0.15, 1.4, 0.16]} />
          <meshLambertMaterial color="#7a4a1d" />
        </mesh>
      ))}
      {[0.42, 0.86, 1.3].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, 0, i === 1 ? 0.02 : -0.015]}>
          <boxGeometry args={[1.62, 0.32, 0.18]} />
          <meshLambertMaterial color={i === 1 ? '#c9742a' : '#b5651d'} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, 0.1]}>
        <circleGeometry args={[0.17, 16]} />
        <meshBasicMaterial color="#fff3d6" />
      </mesh>
    </group>
  );
}

function PunchBag() {
  return (
    <group>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.14, 14]} />
        <meshLambertMaterial color="#343a40" />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.75, 8]} />
        <meshLambertMaterial color="#343a40" />
      </mesh>
      <mesh position={[0, 1.42, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 1.25, 16]} />
        <meshLambertMaterial color="#ef233c" />
      </mesh>
      {[1.0, 1.84].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.395, 0.395, 0.11, 16]} />
          <meshLambertMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0, 2.06, 0]} scale={[1, 0.35, 1]}>
        <sphereGeometry args={[0.38, 14, 10]} />
        <meshLambertMaterial color="#ef233c" />
      </mesh>
    </group>
  );
}

const SHAPES = {
  hurdle: Hurdle,
  beam: Beam,
  block: Block,
  kick: KickBarrier,
  punch: PunchBag,
};

function ObstacleMesh({ obstacle }) {
  const groupRef = useRef(null);
  const badgeRef = useRef(null);
  const Shape = SHAPES[obstacle.type] || Block;
  const badge = getBadgeTexture(obstacle.type);
  const badgeY = BADGE_Y[obstacle.type] ?? 2.2;

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;

    g.position.x = obstacle.lane * LANE_WIDTH;
    g.position.z = obstacle.z;

    if (obstacle.hit) {
      // Obstáculo atingido: tomba para trás e sobe
      const t = Math.max(0, obstacle.z + 0.1);
      g.rotation.x = Math.min(1.3, t * 1.3);
      g.position.y = Math.min(1.6, t * 0.7);
    } else {
      g.rotation.x = 0;
      g.position.y = 0;
    }

    const b = badgeRef.current;
    if (b) {
      b.position.y = badgeY + Math.sin(state.clock.elapsedTime * 3.2 + obstacle.id) * 0.08;
      b.quaternion.copy(state.camera.quaternion);
    }
  });

  return (
    <group ref={groupRef}>
      <Shape />
      <mesh ref={badgeRef} position={[0, badgeY, 0]} renderOrder={5}>
        <planeGeometry args={[0.86, 0.86]} />
        <meshBasicMaterial map={badge} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ObstaclesImpl({ engine }) {
  const version = useSyncExternalStore(
    engine.subscribe,
    () => engine.obstaclesVersion,
    () => engine.obstaclesVersion,
  );
  // `version` é usado apenas para forçar o re-render quando a lista muda.
  void version;
  return (
    <group>
      {engine.obstacles.map((o) => (
        <ObstacleMesh key={o.id} obstacle={o} />
      ))}
    </group>
  );
}

export const Obstacles = memo(ObstaclesImpl);
