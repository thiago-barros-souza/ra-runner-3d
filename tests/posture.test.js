import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureDetector, LM } from '../src/game/gestures.js';
import { GameEngine } from '../src/game/engine.js';

/** Pose em pé, de frente para a câmera (mesma base dos testes de gestos). */
function standingPose() {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const set = (i, x, y, z = 0) => {
    lm[i] = { x, y, z, visibility: 1 };
  };
  set(LM.NOSE, 0.5, 0.25);
  set(LM.L_SHOULDER, 0.36, 0.42);
  set(LM.R_SHOULDER, 0.64, 0.42);
  set(LM.L_ELBOW, 0.32, 0.52);
  set(LM.R_ELBOW, 0.68, 0.52);
  set(LM.L_WRIST, 0.34, 0.62);
  set(LM.R_WRIST, 0.66, 0.62);
  set(LM.L_HIP, 0.4, 0.62);
  set(LM.R_HIP, 0.6, 0.62);
  set(LM.L_KNEE, 0.4, 0.78);
  set(LM.R_KNEE, 0.6, 0.78);
  set(LM.L_ANKLE, 0.4, 0.93);
  set(LM.R_ANKLE, 0.6, 0.93);
  return lm;
}

const ALL_BODY = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const UPPER_BODY = [0, 11, 12, 13, 14, 15, 16];

function clone(lm) {
  return lm.map((p) => ({ ...p }));
}

function move(lm, indices, dx) {
  for (const i of indices) lm[i] = { ...lm[i], x: lm[i].x + dx };
  return lm;
}

test('detector de postura + motor: corpo deslocado e inclinado espelham o personagem', () => {
  const engine = new GameEngine({ rng: () => 0.5, onSfx: () => {} });
  const det = createGestureDetector();
  const pose = standingPose();
  engine.startRun('Ana');

  let t = 0;
  const feed = (lm, frames) => {
    for (let i = 0; i < frames; i += 1) {
      det.update(lm, null, t);
      t += 33;
      engine.setBodyInput(det.getPosture());
      engine.update(0.033);
    }
  };

  // calibração (8 frames) e contagem regressiva
  feed(pose, 100);
  assert.equal(det.isCalibrated(), true);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.lane, 0);
  assert.ok(Math.abs(engine.x) < 0.05);

  // Corpo deslocado para a esquerda do jogador => personagem na faixa esquerda
  // (0.17 / 0.28 ≈ 0.61 larguras de ombro, acima do limiar de 0.5)
  const left = clone(pose);
  move(left, ALL_BODY, 0.17);
  feed(left, 20);
  assert.equal(engine.lane, -1);
  assert.ok(engine.x < -1, `personagem foi para a esquerda (x=${engine.x})`);

  // Voltou ao centro => personagem no meio
  feed(pose, 24);
  assert.equal(engine.lane, 0);
  assert.ok(Math.abs(engine.x) < 0.2, `personagem voltou ao centro (x=${engine.x})`);

  // Corpo deslocado para a direita do jogador => faixa direita
  const right = clone(pose);
  move(right, ALL_BODY, -0.17);
  feed(right, 20);
  assert.equal(engine.lane, 1);
  assert.ok(engine.x > 1, `personagem foi para a direita (x=${engine.x})`);

  // Voltou ao centro e inclinou o tronco para a esquerda do jogador:
  // o personagem inclina para a esquerda na tela sem trocar de faixa
  feed(pose, 24);
  assert.equal(engine.lane, 0);
  const leanLeft = clone(pose);
  move(leanLeft, UPPER_BODY, 0.07);
  feed(leanLeft, 25);
  assert.equal(engine.lane, 0, 'inclinar não troca de faixa');
  assert.ok(engine.lean > 0.15, `personagem inclina para a esquerda (lean=${engine.lean})`);

  // Inclinou para a direita do jogador => inclina para a direita na tela
  const leanRight = clone(pose);
  move(leanRight, UPPER_BODY, -0.07);
  feed(leanRight, 35);
  assert.equal(engine.lane, 0);
  assert.ok(engine.lean < -0.15, `personagem inclina para a direita (lean=${engine.lean})`);
});
