import React, { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { KICK_DURATION, PUNCH_DURATION } from '../game/config.js';

const SKIN = '#f2c29b';
const SHIRT = '#2ec4f1';
const PANTS = '#1e2a4a';
const HAIR = '#2b1d16';
const SHOE = '#f8f9fa';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Corredor estilizado (visto de costas, correndo para -z).
 * Toda a animação é imperativa via refs para não re-renderizar o React a 60fps.
 */
function CharacterImpl({ engine }) {
  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const upperRef = useRef(null);
  const legLRef = useRef(null);
  const legRRef = useRef(null);
  const armLRef = useRef(null);
  const armRRef = useRef(null);
  const shadowRef = useRef(null);

  const anim = useRef({
    runPhase: 0,
    duck: 0,
    legL: 0,
    legR: 0,
    armL: 0,
    armR: 0,
    upperX: -0.08,
    upperY: 0,
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const root = rootRef.current;
    const body = bodyRef.current;
    const upper = upperRef.current;
    if (!root || !body || !upper) return;

    const status = engine.status;
    if (status === 'paused') return;

    // Posição base (faixa + pulo + inclinação lateral)
    root.position.set(engine.x, engine.jumpY, 0);
    root.rotation.z = engine.lean;

    const a = anim.current;
    const moving = status === 'playing' || status === 'victory' || status === 'gameover';
    const grounded = engine.grounded;

    if (moving && grounded) {
      a.runPhase += dt * (9.0 + engine.speed * 0.32);
    } else {
      a.runPhase += dt * 1.6;
    }

    // Agachar (blend suave)
    const duckTarget = engine.duckTimer > 0 ? 1 : 0;
    a.duck += (duckTarget - a.duck) * (1 - Math.exp(-18 * dt));

    // Chute / soco
    const kick =
      engine.kickTimer > 0 ? Math.sin((1 - engine.kickTimer / KICK_DURATION) * Math.PI) : 0;
    const punch =
      engine.punchTimer > 0 ? Math.sin((1 - engine.punchTimer / PUNCH_DURATION) * Math.PI) : 0;

    // Alvos de rotação
    let tLegL;
    let tLegR;
    let tArmL;
    let tArmR;
    if (status === 'gameover' && !grounded) {
      tLegL = 0.6;
      tLegR = -0.4;
      tArmL = 2.2;
      tArmR = 2.2;
    } else if (status === 'gameover') {
      tLegL = 0.15;
      tLegR = -0.15;
      tArmL = 0.3;
      tArmR = -0.3;
    } else if (!grounded) {
      tLegL = 0.62;
      tLegR = -0.38;
      tArmL = 2.35;
      tArmR = 2.35;
    } else if (a.duck > 0.4) {
      tLegL = 0.35;
      tLegR = -0.3;
      tArmL = 0.55;
      tArmR = 0.55;
    } else if (moving) {
      const s = Math.sin(a.runPhase);
      tLegL = s * 0.78;
      tLegR = -s * 0.78;
      tArmL = -s * 0.85;
      tArmR = s * 0.85;
    } else {
      tLegL = 0;
      tLegR = 0;
      tArmL = 0.08;
      tArmR = -0.08;
    }

    if (kick > 0) {
      tLegR = lerp(tLegR, 1.78, kick);
      tLegL = lerp(tLegL, -0.22, kick);
      tArmL = lerp(tArmL, -0.55, kick);
      tArmR = lerp(tArmR, 0.7, kick);
    }
    if (punch > 0) {
      tArmR = lerp(tArmR, 1.68, punch);
      tArmL = lerp(tArmL, -0.5, punch);
      tLegL = lerp(tLegL, 0.25, punch);
      tLegR = lerp(tLegR, -0.25, punch);
    }

    const k = 1 - Math.exp(-22 * dt);
    a.legL = lerp(a.legL, tLegL, k);
    a.legR = lerp(a.legR, tLegR, k);
    a.armL = lerp(a.armL, tArmL, k);
    a.armR = lerp(a.armR, tArmR, k);

    const tUpperX = -0.08 - 0.34 * a.duck - (grounded ? 0.02 : 0.04);
    const tUpperY = 0.32 * punch - 0.2 * kick;
    a.upperX = lerp(a.upperX, tUpperX, 1 - Math.exp(-14 * dt));
    a.upperY = lerp(a.upperY, tUpperY, k);

    if (legLRef.current) legLRef.current.rotation.x = a.legL;
    if (legRRef.current) legRRef.current.rotation.x = a.legR;
    if (armLRef.current) armLRef.current.rotation.x = a.armL;
    if (armRRef.current) armRRef.current.rotation.x = a.armR;

    upper.rotation.x = a.upperX;
    upper.rotation.y = a.upperY;

    // Crouch: comprime o corpo em direção aos pés + leve balanço da corrida
    body.scale.y = 1 - 0.33 * a.duck;
    const bob = moving && grounded ? Math.abs(Math.sin(a.runPhase)) * 0.055 * (1 - a.duck) : 0;
    body.position.y = bob;

    // Reação a dano: inclina para trás
    const hitRatio = engine.hitTimer > 0 ? engine.hitTimer / 0.55 : 0;
    root.rotation.x = 0.28 * hitRatio;

    // Piscar durante a invencibilidade
    const blinking =
      engine.invincible > 0 &&
      engine.hitTimer <= 0 &&
      Math.floor(state.clock.elapsedTime * 12) % 2 === 0;
    root.visible = !blinking;

    // Sombra no chão
    const shadow = shadowRef.current;
    if (shadow) {
      const heightFactor = Math.max(0.55, 1 - engine.jumpY * 0.22);
      shadow.position.set(engine.x, 0.035, 0.02);
      shadow.scale.setScalar(heightFactor * (1 - 0.15 * a.duck));
    }
  });

  return (
    <>
      <group ref={rootRef}>
        <group ref={bodyRef}>
          {/* Quadril / shorts */}
          <mesh position={[0, 1.0, 0]}>
            <boxGeometry args={[0.52, 0.28, 0.36]} />
            <meshLambertMaterial color={PANTS} />
          </mesh>

          {/* Perna esquerda */}
          <group ref={legLRef} position={[-0.16, 0.98, 0]}>
            <mesh position={[0, -0.42, 0]}>
              <capsuleGeometry args={[0.115, 0.6, 4, 8]} />
              <meshLambertMaterial color={PANTS} />
            </mesh>
            <mesh position={[0, -0.66, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.14, 7]} />
              <meshLambertMaterial color={SHOE} />
            </mesh>
            <mesh position={[0, -0.88, -0.08]}>
              <boxGeometry args={[0.24, 0.14, 0.44]} />
              <meshLambertMaterial color={SHOE} />
            </mesh>
            <mesh position={[0, -0.955, -0.08]}>
              <boxGeometry args={[0.25, 0.035, 0.45]} />
              <meshLambertMaterial color="#ffb703" />
            </mesh>
          </group>

          {/* Perna direita */}
          <group ref={legRRef} position={[0.16, 0.98, 0]}>
            <mesh position={[0, -0.42, 0]}>
              <capsuleGeometry args={[0.115, 0.6, 4, 8]} />
              <meshLambertMaterial color={PANTS} />
            </mesh>
            <mesh position={[0, -0.66, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.14, 7]} />
              <meshLambertMaterial color={SHOE} />
            </mesh>
            <mesh position={[0, -0.88, -0.08]}>
              <boxGeometry args={[0.24, 0.14, 0.44]} />
              <meshLambertMaterial color={SHOE} />
            </mesh>
            <mesh position={[0, -0.955, -0.08]}>
              <boxGeometry args={[0.25, 0.035, 0.45]} />
              <meshLambertMaterial color="#ffb703" />
            </mesh>
          </group>

          {/* Parte superior (torso, cabeça, braços) — pivô nos quadris */}
          <group ref={upperRef} position={[0, 1.05, 0]}>
            <group position={[0, -1.05, 0]}>
              {/* Torso */}
              <mesh position={[0, 1.27, 0]}>
                <capsuleGeometry args={[0.255, 0.38, 5, 10]} />
                <meshLambertMaterial color={SHIRT} />
              </mesh>
              {/* Faixa / número nas costas */}
              <mesh position={[0, 1.38, 0.24]}>
                <boxGeometry args={[0.3, 0.16, 0.06]} />
                <meshLambertMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0, 1.38, 0.272]}>
                <boxGeometry args={[0.12, 0.1, 0.02]} />
                <meshLambertMaterial color={PANTS} />
              </mesh>

              {/* Pescoço + cabeça */}
              <mesh position={[0, 1.66, 0]}>
                <cylinderGeometry args={[0.09, 0.1, 0.16, 7]} />
                <meshLambertMaterial color={SKIN} />
              </mesh>
              <mesh position={[0, 1.88, 0]}>
                <sphereGeometry args={[0.23, 12, 10]} />
                <meshLambertMaterial color={SKIN} />
              </mesh>
              {/* Cabelo (visto de costas) */}
              <mesh position={[0, 1.94, 0.025]} scale={[1, 0.86, 1]}>
                <sphereGeometry args={[0.245, 12, 10]} />
                <meshLambertMaterial color={HAIR} />
              </mesh>
              {/* Faixa de cabeça */}
              <mesh position={[0, 1.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.238, 0.032, 6, 16]} />
                <meshLambertMaterial color="#ffb703" />
              </mesh>

              {/* Braço esquerdo */}
              <group ref={armLRef} position={[-0.35, 1.52, 0]}>
                <mesh position={[0, -0.08, 0]}>
                  <cylinderGeometry args={[0.115, 0.105, 0.22, 7]} />
                  <meshLambertMaterial color={SHIRT} />
                </mesh>
                <mesh position={[0, -0.36, 0]}>
                  <capsuleGeometry args={[0.085, 0.38, 4, 8]} />
                  <meshLambertMaterial color={SKIN} />
                </mesh>
                <mesh position={[0, -0.66, 0]}>
                  <sphereGeometry args={[0.105, 8, 6]} />
                  <meshLambertMaterial color={SKIN} />
                </mesh>
              </group>

              {/* Braço direito */}
              <group ref={armRRef} position={[0.35, 1.52, 0]}>
                <mesh position={[0, -0.08, 0]}>
                  <cylinderGeometry args={[0.115, 0.105, 0.22, 7]} />
                  <meshLambertMaterial color={SHIRT} />
                </mesh>
                <mesh position={[0, -0.36, 0]}>
                  <capsuleGeometry args={[0.085, 0.38, 4, 8]} />
                  <meshLambertMaterial color={SKIN} />
                </mesh>
                <mesh position={[0, -0.66, 0]}>
                  <sphereGeometry args={[0.105, 8, 6]} />
                  <meshLambertMaterial color={SKIN} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* Sombra (fora do root para ficar sempre no chão) */}
      <mesh ref={shadowRef} position={[0, 0.035, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.62, 18]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.24} depthWrite={false} />
      </mesh>
    </>
  );
}

export const Character = memo(CharacterImpl);
