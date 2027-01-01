import React, { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const MAX_PARTICLES = 90;

/** Partículas de impacto (pool em InstancedMesh, sem alocações por frame). */
function ParticlesImpl({ engine }) {
  const meshRef = useRef(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const particles = engine.particles;
    const count = Math.min(particles.length, MAX_PARTICLES);

    for (let i = 0; i < count; i += 1) {
      const p = particles[i];
      const fade = Math.max(0.15, p.life / p.maxLife);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.id * 0.7 + p.life * 6, p.id * 0.3, 0);
      dummy.scale.setScalar(p.size * (0.5 + 0.7 * fade));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(p.color);
      mesh.setColorAt(i, color);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 5]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

export const Particles = memo(ParticlesImpl);
