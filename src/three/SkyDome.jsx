import React, { memo, useMemo } from 'react';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  uniform float exponent;
  varying vec3 vWorldPosition;
  void main() {
    float h = normalize(vWorldPosition).y;
    float t = pow(clamp(h, 0.0, 1.0), exponent);
    gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
  }
`;

/** Céu em gradiente (esfera invertida) + astros decorativos por tema. */
function SkyDomeImpl({ theme }) {
  const uniforms = useMemo(
    () => ({
      topColor: { value: new THREE.Color(theme.skyTop) },
      bottomColor: { value: new THREE.Color(theme.skyBottom) },
      exponent: { value: 0.75 },
    }),
    [theme.skyTop, theme.skyBottom],
  );

  const stars = useMemo(() => {
    if (theme.scenery !== 'space' && theme.scenery !== 'city' && theme.scenery !== 'rainbow')
      return null;
    const count = theme.scenery === 'space' ? 420 : 140;
    const positions = new Float32Array(count * 3);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i += 1) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.42; // metade superior do céu
      const r = 120;
      positions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      positions[i * 3 + 1] = Math.sin(phi) * r + 6;
      positions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r - 30;
    }
    return positions;
  }, [theme.scenery]);

  const celestialColor =
    theme.scenery === 'space' ? '#b8c7ff' : theme.scenery === 'volcano' ? '#ff7b3a' : '#fff3c4';
  const celestialPos = [-34, 34, -100];
  const showSun = theme.scenery !== 'space' && theme.scenery !== 'candy';

  return (
    <group>
      <mesh scale={[-1, 1, 1]} renderOrder={-10}>
        <sphereGeometry args={[150, 24, 16]} />
        <shaderMaterial
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {stars && (
        <points frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[stars, 3]} />
          </bufferGeometry>
          <pointsMaterial
            color="#ffffff"
            size={1.1}
            sizeAttenuation={false}
            transparent
            opacity={0.85}
            fog={false}
            depthWrite={false}
          />
        </points>
      )}

      {showSun && (
        <mesh position={celestialPos}>
          <sphereGeometry args={[8, 20, 14]} />
          <meshBasicMaterial
            color={celestialColor}
            fog={false}
            toneMapped={false}
            transparent
            opacity={0.92}
          />
        </mesh>
      )}

      {theme.scenery === 'space' && (
        <>
          <mesh position={[-30, 30, -90]}>
            <sphereGeometry args={[11, 24, 18]} />
            <meshLambertMaterial
              color="#bd93f9"
              emissive="#6a3fc0"
              emissiveIntensity={0.55}
              fog={false}
            />
          </mesh>
          <mesh position={[-30, 30, -90]} rotation={[1.25, 0.2, 0.35]}>
            <torusGeometry args={[17, 1.4, 8, 40]} />
            <meshLambertMaterial
              color="#ffd166"
              emissive="#ff9f1c"
              emissiveIntensity={0.4}
              fog={false}
            />
          </mesh>
          <mesh position={[42, 24, -105]}>
            <sphereGeometry args={[6, 20, 14]} />
            <meshLambertMaterial
              color="#4cc9f0"
              emissive="#1a6f9e"
              emissiveIntensity={0.5}
              fog={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

export const SkyDome = memo(SkyDomeImpl);
