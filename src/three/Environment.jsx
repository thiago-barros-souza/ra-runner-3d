import React, { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LANE_WIDTH } from '../game/config.js';

const ROAD_WIDTH = 9.2;
const PROP_PERIOD = 90;
const DASH_PERIOD = 88;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// -----------------------------------------------------------------------------
// Formas dos cenários (low-poly, leves)
// -----------------------------------------------------------------------------

function Tree({ color, variant }) {
  const leaves = ['#3f9b4f', '#57b85f', '#2f8a45'];
  return (
    <group>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.2, 0.3, 1.8, 7]} />
        <meshLambertMaterial color="#7a5230" />
      </mesh>
      <mesh position={[0, 2.3, 0]}>
        <sphereGeometry args={[1.05, 10, 8]} />
        <meshLambertMaterial color={leaves[variant % 3]} />
      </mesh>
      <mesh position={[0.55, 1.9, 0.2]}>
        <sphereGeometry args={[0.68, 9, 7]} />
        <meshLambertMaterial color={leaves[(variant + 1) % 3]} />
      </mesh>
      <mesh position={[-0.5, 2.0, -0.1]}>
        <sphereGeometry args={[0.72, 9, 7]} />
        <meshLambertMaterial color={leaves[(variant + 2) % 3]} />
      </mesh>
    </group>
  );
}

function Bush({ color = '#4caf50' }) {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.62, 9, 7]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0.5, 0.38, 0.1]}>
        <sphereGeometry args={[0.45, 9, 7]} />
        <meshLambertMaterial color="#3e8e41" />
      </mesh>
    </group>
  );
}

function Flower({ variant }) {
  const colors = ['#ff7aa2', '#ffd166', '#ffffff'];
  return (
    <group>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.035, 0.045, 0.56, 5]} />
        <meshLambertMaterial color="#3e8e41" />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <sphereGeometry args={[0.18, 8, 6]} />
        <meshLambertMaterial color={colors[variant % 3]} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <sphereGeometry args={[0.07, 6, 5]} />
        <meshLambertMaterial color="#ffb703" />
      </mesh>
    </group>
  );
}

function Palm({ variant }) {
  const leaves = ['#2f9e44', '#38b000', '#2d8a4e'];
  const angles = [0, 1.26, 2.51, 3.77, 5.03];
  return (
    <group>
      <mesh position={[0, 1.8, 0]} rotation={[0, 0, variant === 0 ? 0.1 : -0.12]}>
        <cylinderGeometry args={[0.16, 0.26, 3.6, 7]} />
        <meshLambertMaterial color="#9c6b3f" />
      </mesh>
      <group position={[0, 3.55, 0]}>
        {angles.map((a, i) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh position={[0.85, -0.18, 0]} rotation={[0, 0, -1.25]} scale={[1, 1, 0.35]}>
              <coneGeometry args={[0.42, 1.9, 5]} />
              <meshLambertMaterial color={leaves[i % 3]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0.18, -0.1, 0.1]}>
          <sphereGeometry args={[0.16, 7, 5]} />
          <meshLambertMaterial color="#6b4226" />
        </mesh>
      </group>
    </group>
  );
}

function Rock({ color = '#8d99ae' }) {
  return (
    <mesh position={[0, 0.45, 0]} scale={[1.25, 0.8, 1]} rotation={[0.2, 0.5, 0.1]}>
      <dodecahedronGeometry args={[0.72, 0]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Umbrella({ variant }) {
  const colors = ['#ff6b6b', '#4cc9f0', '#ffd166'];
  return (
    <group>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 2.2, 6]} />
        <meshLambertMaterial color="#f8f9fa" />
      </mesh>
      <mesh position={[0, 2.32, 0]}>
        <coneGeometry args={[1.35, 0.55, 8]} />
        <meshLambertMaterial color={colors[variant % 3]} />
      </mesh>
      <mesh position={[0, 2.66, 0]}>
        <sphereGeometry args={[0.08, 6, 5]} />
        <meshLambertMaterial color="#ffd166" />
      </mesh>
    </group>
  );
}

function Building({ variant, accent }) {
  const height = [6.5, 9, 12][variant % 3];
  const body = ['#1b1236', '#241646', '#160d2b'][variant % 3];
  const glow = [accent, '#00f5d4', '#ffd166'][variant % 3];
  const bands = [];
  for (let y = 1.4; y < height - 0.6; y += 1.15) bands.push(y);
  return (
    <group>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[2.6, height, 2.4]} />
        <meshLambertMaterial color={body} />
      </mesh>
      {bands.map((y) => (
        <mesh key={y} position={[0, y, 1.22]}>
          <boxGeometry args={[2.1, 0.14, 0.06]} />
          <meshBasicMaterial color={glow} />
        </mesh>
      ))}
      <mesh position={[0.6, height + 0.7, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 1.4, 5]} />
        <meshLambertMaterial color="#3b2f63" />
      </mesh>
      <mesh position={[0.6, height + 1.45, 0]}>
        <sphereGeometry args={[0.16, 6, 5]} />
        <meshBasicMaterial color="#ff2e97" />
      </mesh>
    </group>
  );
}

function Lamp({ accent }) {
  return (
    <group>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.07, 0.1, 3.2, 6]} />
        <meshLambertMaterial color="#2b2145" />
      </mesh>
      <mesh position={[0.32, 3.16, 0]}>
        <boxGeometry args={[0.7, 0.08, 0.08]} />
        <meshLambertMaterial color="#2b2145" />
      </mesh>
      <mesh position={[0.66, 3.05, 0]}>
        <sphereGeometry args={[0.22, 8, 6]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}

function Cactus({ variant }) {
  return (
    <group>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.28, 0.32, 2.2, 8]} />
        <meshLambertMaterial color="#2f8f5b" />
      </mesh>
      <mesh position={[0.55, 1.25, 0]}>
        <cylinderGeometry args={[0.15, 0.17, 0.85, 7]} />
        <meshLambertMaterial color="#2f8f5b" />
      </mesh>
      <mesh position={[0.38, 0.9, 0]}>
        <sphereGeometry args={[0.17, 7, 5]} />
        <meshLambertMaterial color="#2f8f5b" />
      </mesh>
      <mesh position={[-0.48, 1.55, 0]}>
        <cylinderGeometry args={[0.13, 0.15, 0.65, 7]} />
        <meshLambertMaterial color="#2f8f5b" />
      </mesh>
      <mesh position={[-0.34, 1.28, 0]}>
        <sphereGeometry args={[0.15, 7, 5]} />
        <meshLambertMaterial color="#2f8f5b" />
      </mesh>
      {variant === 0 && (
        <mesh position={[0, 2.28, 0]}>
          <sphereGeometry args={[0.16, 7, 5]} />
          <meshLambertMaterial color="#ff5d8f" />
        </mesh>
      )}
    </group>
  );
}

function Pyramid() {
  return (
    <mesh position={[0, 1.2, 0]} rotation={[0, Math.PI / 4, 0]}>
      <coneGeometry args={[2.1, 2.4, 4]} />
      <meshLambertMaterial color="#d9a441" />
    </mesh>
  );
}

function Mushroom({ variant }) {
  const caps = ['#ff5d8f', '#a7f432', '#7cf5ff'];
  return (
    <group>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.18, 0.26, 1.1, 8]} />
        <meshLambertMaterial color="#f1e3c8" />
      </mesh>
      <mesh position={[0, 1.25, 0]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[0.85, 10, 7]} />
        <meshLambertMaterial
          color={caps[variant % 3]}
          emissive={caps[variant % 3]}
          emissiveIntensity={0.28}
        />
      </mesh>
      <mesh position={[0.35, 1.6, 0.3]}>
        <sphereGeometry args={[0.12, 6, 5]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.3, 1.62, -0.2]}>
        <sphereGeometry args={[0.1, 6, 5]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Pine() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.2, 0.28, 1.0, 7]} />
        <meshLambertMaterial color="#6b4f3a" />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <coneGeometry args={[1.3, 1.6, 8]} />
        <meshLambertMaterial color="#2f6f55" />
      </mesh>
      <mesh position={[0, 2.35, 0]}>
        <coneGeometry args={[1.0, 1.4, 8]} />
        <meshLambertMaterial color="#2f7d5b" />
      </mesh>
      <mesh position={[0, 3.1, 0]}>
        <coneGeometry args={[0.7, 1.2, 8]} />
        <meshLambertMaterial color="#35906a" />
      </mesh>
      <mesh position={[0, 2.12, 0]}>
        <coneGeometry args={[0.85, 0.5, 8]} />
        <meshLambertMaterial color="#f4f9ff" />
      </mesh>
      <mesh position={[0, 2.9, 0]}>
        <coneGeometry args={[0.58, 0.45, 8]} />
        <meshLambertMaterial color="#f4f9ff" />
      </mesh>
      <mesh position={[0, 3.52, 0]}>
        <coneGeometry args={[0.4, 0.5, 8]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Snowman() {
  return (
    <group>
      <mesh position={[0, 0.65, 0]}>
        <sphereGeometry args={[0.65, 10, 8]} />
        <meshLambertMaterial color="#f8fbff" />
      </mesh>
      <mesh position={[0, 1.52, 0]}>
        <sphereGeometry args={[0.46, 10, 8]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 1.98, 0]}>
        <cylinderGeometry args={[0.28, 0.3, 0.26, 8]} />
        <meshLambertMaterial color="#2b2d42" />
      </mesh>
      <mesh position={[0, 2.22, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.22, 8]} />
        <meshLambertMaterial color="#2b2d42" />
      </mesh>
      <mesh position={[0, 1.55, 0.48]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.09, 0.4, 6]} />
        <meshLambertMaterial color="#ff9f1c" />
      </mesh>
      <mesh position={[0, 1.55, -0.1]}>
        <boxGeometry args={[0.9, 0.12, 0.14]} />
        <meshLambertMaterial color="#e63946" />
      </mesh>
    </group>
  );
}

function Spire({ variant }) {
  const h = [3.6, 4.8, 3.0][variant % 3];
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <coneGeometry args={[1.05, h, 6]} />
        <meshLambertMaterial color="#3a2320" />
      </mesh>
      <mesh position={[0, h - 0.25, 0]}>
        <sphereGeometry args={[0.22, 7, 5]} />
        <meshBasicMaterial color="#ff6b1a" />
      </mesh>
    </group>
  );
}

function LavaRock() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} rotation={[0.3, 0.7, 0.2]}>
        <dodecahedronGeometry args={[0.82, 0]} />
        <meshLambertMaterial color="#2b1a17" />
      </mesh>
      <mesh position={[0.1, 0.75, 0.55]} rotation={[0.5, 0.2, 0.4]}>
        <dodecahedronGeometry args={[0.3, 0]} />
        <meshBasicMaterial color="#ff5a1f" />
      </mesh>
    </group>
  );
}

function DeadTree() {
  return (
    <group>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.16, 0.3, 2.4, 6]} />
        <meshLambertMaterial color="#2e1d18" />
      </mesh>
      <mesh position={[0.5, 2.3, 0]} rotation={[0, 0, -0.9]}>
        <cylinderGeometry args={[0.06, 0.12, 1.3, 5]} />
        <meshLambertMaterial color="#2e1d18" />
      </mesh>
      <mesh position={[-0.45, 2.0, 0]} rotation={[0, 0, 0.8]}>
        <cylinderGeometry args={[0.05, 0.1, 1.1, 5]} />
        <meshLambertMaterial color="#2e1d18" />
      </mesh>
    </group>
  );
}

function Planet({ variant }) {
  const colors = ['#ff8fab', '#7cf5ff', '#bd93f9'];
  const r = [1.7, 1.2, 2.1][variant % 3];
  const y = [4.8, 3.2, 6.2][variant % 3];
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[0.4, 0.2, 0]}>
        <sphereGeometry args={[r, 16, 12]} />
        <meshLambertMaterial
          color={colors[variant % 3]}
          emissive={colors[variant % 3]}
          emissiveIntensity={0.22}
        />
      </mesh>
      {variant !== 1 && (
        <mesh rotation={[1.2, 0.25, 0.4]}>
          <torusGeometry args={[r * 1.6, r * 0.12, 6, 28]} />
          <meshLambertMaterial color="#ffe66d" emissive="#ff9f1c" emissiveIntensity={0.3} />
        </mesh>
      )}
    </group>
  );
}

function Crystal({ variant }) {
  const colors = ['#7cf5ff', '#ff7ad9', '#ffe66d', '#a7f432'];
  const y = [1.7, 2.6, 1.2][variant % 3];
  return (
    <mesh position={[0, y, 0]} scale={[0.7, 1.7, 0.7]} rotation={[0, variant * 0.5, 0.12]}>
      <octahedronGeometry args={[0.8, 0]} />
      <meshLambertMaterial
        color={colors[variant % 4]}
        emissive={colors[variant % 4]}
        emissiveIntensity={0.55}
      />
    </mesh>
  );
}

function Tower({ variant, accent }) {
  const h = [7.5, 10.5, 6][variant % 3];
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[2.3, h, 2.3]} />
        <meshLambertMaterial color="#d8e6f2" />
      </mesh>
      {[2, 4, 6, 8]
        .filter((y) => y < h - 0.8)
        .map((y) => (
          <mesh key={y} position={[0, y, 1.18]}>
            <boxGeometry args={[2.0, 0.16, 0.06]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        ))}
      <mesh position={[0, h + 0.5, 0]}>
        <torusGeometry args={[0.6, 0.1, 6, 18]} />
        <meshBasicMaterial color="#7df9ff" />
      </mesh>
    </group>
  );
}

function HoloRing({ accent }) {
  return (
    <group position={[0, 4.2, 0]}>
      <mesh>
        <torusGeometry args={[1.15, 0.1, 8, 26]} />
        <meshBasicMaterial color={accent} />
      </mesh>
      <mesh rotation={[0, 0, 0.6]}>
        <torusGeometry args={[0.7, 0.07, 8, 20]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Pylon({ accent }) {
  return (
    <group>
      <mesh position={[0, 1.3, 0]}>
        <coneGeometry args={[0.6, 2.6, 4]} />
        <meshLambertMaterial color="#9bd6e8" />
      </mesh>
      <mesh position={[0, 2.8, 0]}>
        <sphereGeometry args={[0.24, 8, 6]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}

function Pillar({ variant }) {
  return (
    <group>
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[1.35, 0.36, 1.35]} />
        <meshLambertMaterial color="#9c8b63" />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <boxGeometry args={[0.9, 3.2, 0.9]} />
        <meshLambertMaterial color="#b7a57a" />
      </mesh>
      <mesh position={[0, 3.68, 0]}>
        <boxGeometry args={[1.35, 0.36, 1.35]} />
        <meshLambertMaterial color="#9c8b63" />
      </mesh>
      <mesh position={[0.1, 3.92, 0]} scale={[1, 0.4, 1]}>
        <sphereGeometry args={[0.65, 8, 6]} />
        <meshLambertMaterial color={variant === 0 ? '#5d8a3e' : '#6f9b4a'} />
      </mesh>
    </group>
  );
}

function Ruin({ variant }) {
  const h = [1.8, 2.6, 1.2][variant % 3];
  return (
    <group>
      <mesh position={[0, h / 2, 0]} rotation={[0, 0.2, variant === 1 ? 0.12 : -0.08]}>
        <boxGeometry args={[1.5, h, 1.2]} />
        <meshLambertMaterial color="#a3926a" />
      </mesh>
      <mesh position={[0.4, h + 0.2, 0.1]} rotation={[0.2, 0, 0.5]}>
        <boxGeometry args={[0.7, 0.3, 1.0]} />
        <meshLambertMaterial color="#8f7f58" />
      </mesh>
    </group>
  );
}

function Lollipop({ variant }) {
  const colors = ['#ff5fa2', '#7cf5ff', '#ffe66d'];
  return (
    <group>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 2.6, 6]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.2, 18]} />
        <meshLambertMaterial color={colors[variant % 3]} />
      </mesh>
      <mesh position={[0, 2.95, 0.11]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.06, 16]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Cupcake() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.56, 0.42, 0.7, 10]} />
        <meshLambertMaterial color="#d9a066" />
      </mesh>
      <mesh position={[0, 0.98, 0]} scale={[1, 0.7, 1]}>
        <sphereGeometry args={[0.62, 10, 7]} />
        <meshLambertMaterial color="#ff9ecb" />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <sphereGeometry args={[0.15, 7, 5]} />
        <meshLambertMaterial color="#e63946" />
      </mesh>
    </group>
  );
}

function CandyCane() {
  return (
    <group>
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.11, 0.11, 2.5, 7]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      {[0.4, 0.95, 1.5, 2.05].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0.35, 0, 0.2]}>
          <cylinderGeometry args={[0.125, 0.125, 0.16, 7]} />
          <meshLambertMaterial color="#e63946" />
        </mesh>
      ))}
      <mesh position={[0.3, 2.62, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.3, 0.11, 7, 14, Math.PI]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Orb({ variant }) {
  const colors = ['#7cf5ff', '#ffe66d', '#ff7ad9'];
  return (
    <group position={[0, [3.4, 4.6, 2.6][variant % 3], 0]}>
      <mesh>
        <sphereGeometry args={[0.85, 14, 10]} />
        <meshLambertMaterial
          color={colors[variant % 3]}
          emissive={colors[variant % 3]}
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh rotation={[1.1, 0.4, 0]}>
        <torusGeometry args={[1.3, 0.06, 6, 24]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

const SCENERY_KINDS = {
  park: ['tree', 'tree', 'bush', 'flower'],
  beach: ['palm', 'palm', 'rock', 'umbrella'],
  city: ['building', 'building', 'lamp', 'building'],
  desert: ['cactus', 'cactus', 'rock', 'pyramid'],
  forest: ['tree', 'mushroom', 'mushroom', 'bush'],
  snow: ['pine', 'pine', 'rock', 'snowman'],
  volcano: ['spire', 'lavaRock', 'deadTree', 'spire'],
  space: ['planet', 'asteroid', 'crystal'],
  future: ['tower', 'tower', 'holoRing', 'pylon'],
  temple: ['pillar', 'ruin', 'pillar', 'bush'],
  candy: ['lollipop', 'lollipop', 'cupcake', 'candyCane'],
  rainbow: ['crystal', 'orb', 'crystal', 'orb'],
};

function Prop({ kind, variant, accent, snowColor }) {
  switch (kind) {
    case 'tree':
      return <Tree variant={variant} />;
    case 'bush':
      return <Bush color={snowColor || '#4caf50'} />;
    case 'flower':
      return <Flower variant={variant} />;
    case 'palm':
      return <Palm variant={variant} />;
    case 'rock':
      return <Rock color={snowColor || '#8d99ae'} />;
    case 'umbrella':
      return <Umbrella variant={variant} />;
    case 'building':
      return <Building variant={variant} accent={accent} />;
    case 'lamp':
      return <Lamp accent={accent} />;
    case 'cactus':
      return <Cactus variant={variant} />;
    case 'pyramid':
      return <Pyramid />;
    case 'mushroom':
      return <Mushroom variant={variant} />;
    case 'pine':
      return <Pine />;
    case 'snowman':
      return <Snowman />;
    case 'spire':
      return <Spire variant={variant} />;
    case 'lavaRock':
      return <LavaRock />;
    case 'deadTree':
      return <DeadTree />;
    case 'planet':
      return <Planet variant={variant} />;
    case 'asteroid':
      return <Rock color="#6c757d" />;
    case 'crystal':
      return <Crystal variant={variant} />;
    case 'tower':
      return <Tower variant={variant} accent={accent} />;
    case 'holoRing':
      return <HoloRing accent={accent} />;
    case 'pylon':
      return <Pylon accent={accent} />;
    case 'pillar':
      return <Pillar variant={variant} />;
    case 'ruin':
      return <Ruin variant={variant} />;
    case 'lollipop':
      return <Lollipop variant={variant} />;
    case 'cupcake':
      return <Cupcake />;
    case 'candyCane':
      return <CandyCane />;
    case 'orb':
      return <Orb variant={variant} />;
    default:
      return null;
  }
}

// -----------------------------------------------------------------------------
// Pista + cenário com reciclagem (scroll infinito)
// -----------------------------------------------------------------------------

const DASH_COUNT = 16;

function EnvironmentImpl({ theme, engine }) {
  const dashGroupRef = useRef(null);
  const propGroupRef = useRef(null);

  // Posições base determinísticas dos props (por tema)
  const props = useMemo(() => {
    const rand = seededRandom(1000 + theme.id * 97);
    const kinds = SCENERY_KINDS[theme.scenery] || SCENERY_KINDS.park;
    const list = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i += 1) {
        const zBase = (i + rand() * 0.75) * (PROP_PERIOD / 7);
        const kind = kinds[Math.floor(rand() * kinds.length)];
        const x = side * (6.4 + rand() * (kind === 'building' || kind === 'tower' ? 5.5 : 10.5));
        const scale = 0.85 + rand() * 0.6;
        const variant = Math.floor(rand() * 3);
        list.push({ key: `${side}-${i}`, side, kind, x, zBase, scale, variant });
      }
    }
    return list;
  }, [theme.id, theme.scenery]);

  useFrame(() => {
    const scroll = engine.totalDistance;

    const dashGroup = dashGroupRef.current;
    if (dashGroup) {
      for (const child of dashGroup.children) {
        const zBase = child.userData.zBase;
        child.position.z = ((zBase + scroll) % DASH_PERIOD) - 78;
      }
    }

    const propGroup = propGroupRef.current;
    if (propGroup) {
      for (const child of propGroup.children) {
        const zBase = child.userData.zBase;
        child.position.z = ((zBase + scroll) % PROP_PERIOD) - 82;
      }
    }
  });

  const snowColor = theme.scenery === 'snow' ? '#e9f2fb' : null;

  return (
    <group>
      {/* Chão amplo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -40]} receiveShadow>
        <planeGeometry args={[420, 420]} />
        <meshLambertMaterial color={theme.ground} />
      </mesh>

      {/* Pista */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -47.5]}>
        <planeGeometry args={[ROAD_WIDTH, 130]} />
        <meshLambertMaterial color={theme.road} />
      </mesh>

      {/* Guias laterais */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (ROAD_WIDTH / 2 - 0.12), 0.07, -47.5]}>
          <boxGeometry args={[0.32, 0.14, 130]} />
          <meshLambertMaterial color={theme.accent} />
        </mesh>
      ))}

      {/* Faixas divisórias em movimento */}
      <group ref={dashGroupRef}>
        {[-1, 1].map((side) =>
          Array.from({ length: DASH_COUNT }, (_, i) => {
            const zBase = i * (DASH_PERIOD / DASH_COUNT);
            return (
              <mesh
                key={`${side}-${i}`}
                position={[side * (LANE_WIDTH / 2), 0.025, -70]}
                rotation={[-Math.PI / 2, 0, 0]}
                userData={{ zBase }}
              >
                <planeGeometry args={[0.14, 2.4]} />
                <meshBasicMaterial color={theme.lane} transparent opacity={0.85} />
              </mesh>
            );
          }),
        )}
      </group>

      {/* Cenário lateral */}
      <group ref={propGroupRef}>
        {props.map((p) => (
          <group key={p.key} position={[p.x, 0, 0]} userData={{ zBase: p.zBase }}>
            <group scale={p.scale} rotation={[0, p.side === -1 ? 0.35 : -0.35, 0]}>
              <Prop kind={p.kind} variant={p.variant} accent={theme.accent} snowColor={snowColor} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

export const Environment = memo(EnvironmentImpl);
