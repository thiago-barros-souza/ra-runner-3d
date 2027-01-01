import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureDetector, LM } from '../src/game/gestures.js';

/** Cria 33 landmarks em pose "em pé, de frente para a câmera". */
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

function clone(lm) {
  return lm.map((p) => ({ ...p }));
}

/** Translada um conjunto de landmarks (simula passo lateral / agachar). */
function move(lm, indices, dx, dy, dz = 0) {
  for (const i of indices) {
    lm[i] = { ...lm[i], x: lm[i].x + dx, y: lm[i].y + dy, z: lm[i].z + dz };
  }
  return lm;
}

const ALL_BODY = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

function calibratedDetector() {
  const det = createGestureDetector();
  const pose = standingPose();
  for (let i = 0; i < 10; i += 1) {
    const actions = det.update(pose, null, i * 33);
    assert.deepEqual(actions, []);
  }
  assert.equal(det.isCalibrated(), true);
  return det;
}

test('calibra após alguns frames em pé e ignora pose incompleta', () => {
  const det = createGestureDetector();
  assert.deepEqual(det.update(null, null, 0), []);
  assert.deepEqual(det.update([], null, 0), []);
  assert.equal(det.isCalibrated(), false);

  const pose = standingPose();
  for (let i = 0; i < 7; i += 1) det.update(pose, null, i * 33);
  assert.equal(det.isCalibrated(), false);
  det.update(pose, null, 8 * 33);
  assert.equal(det.isCalibrated(), true);
});

test('pose em pé não dispara nenhuma ação', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  for (let i = 0; i < 30; i += 1) {
    assert.deepEqual(det.update(pose, null, 1000 + i * 33), []);
  }
});

test('pular: os dois braços acima da cabeça, com borda e cooldown', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  // apenas um braço: não pula
  let p = clone(pose);
  p[LM.L_WRIST].y = 0.1;
  assert.deepEqual(det.update(p, null, 1000), []);
  // os dois braços
  p = clone(pose);
  p[LM.L_WRIST].y = 0.1;
  p[LM.R_WRIST].y = 0.1;
  assert.deepEqual(det.update(p, null, 1033), ['jump']);
  // mantendo os braços levantados não repete
  assert.deepEqual(det.update(p, null, 1100), []);
  assert.deepEqual(det.update(p, null, 1900), []);
  // abaixa e levanta novamente após o cooldown
  det.update(pose, null, 2000);
  assert.deepEqual(det.update(p, null, 2066), ['jump']);
});

test('agachar: tronco desce e dispara duck (mantém enquanto agachado)', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  const duck = clone(pose);
  move(duck, ALL_BODY, 0, 0.16);
  assert.deepEqual(det.update(duck, null, 1000), ['duck']);
  // mantendo agachado, re-dispara após o cooldown para segurar o agachamento
  assert.deepEqual(det.update(duck, null, 1100), []);
  assert.deepEqual(det.update(duck, null, 1450), ['duck']);
  // voltou a ficar em pé
  det.update(pose, null, 1500);
  det.update(pose, null, 1600);
  assert.deepEqual(det.update(pose, null, 1700), []);
});

test('postura: deslocamento lateral vira offsetX contínuo e espelhado (sem ação discreta)', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  assert.deepEqual(det.getPosture(), { offsetX: 0, lean: 0 });

  // corpo deslocado para a esquerda do jogador => x aumenta na imagem crua
  // 0.14 / 0.28 (largura dos ombros) = 0.5
  const left = clone(pose);
  move(left, ALL_BODY, 0.14, 0);
  let t = 1000;
  for (let i = 0; i < 40; i += 1) {
    assert.deepEqual(det.update(left, null, t), [], 'faixa agora é postura contínua, não ação');
    t += 33;
  }
  const pLeft = det.getPosture();
  assert.ok(
    pLeft.offsetX > 0.45 && pLeft.offsetX <= 0.5,
    `offsetX esquerda ~0.5, veio ${pLeft.offsetX}`,
  );
  assert.equal(pLeft.lean, 0, 'deslocar o corpo inteiro não inclina');

  // deslocado para a direita => offsetX negativo (-0.21 / 0.28 = -0.75)
  const right = clone(pose);
  move(right, ALL_BODY, -0.21, 0);
  for (let i = 0; i < 40; i += 1) {
    det.update(right, null, t);
    t += 33;
  }
  const pRight = det.getPosture();
  assert.ok(
    pRight.offsetX < -0.68 && pRight.offsetX > -0.76,
    `offsetX direita ~-0.75, veio ${pRight.offsetX}`,
  );

  // suavização temporal: um único frame no centro não salta direto para zero
  det.update(pose, null, t);
  const pOneFrame = det.getPosture();
  assert.ok(pOneFrame.offsetX < 0 && pOneFrame.offsetX > -0.68, 'offset suaviza em vez de saltar');

  // um leve balanço perto do centro fica dentro da zona morta
  const sway = clone(pose);
  move(sway, ALL_BODY, 0.03, 0);
  for (let i = 0; i < 40; i += 1) {
    det.update(sway, null, t);
    t += 33;
  }
  assert.ok(Math.abs(det.getPosture().offsetX) < 0.2);
});

/** Inclina o tronco: ombros, cabeça e braços deslocam; quadris e pernas ficam. */
function leanPose(pose, shift) {
  const p = clone(pose);
  move(
    p,
    [LM.NOSE, LM.L_SHOULDER, LM.R_SHOULDER, LM.L_ELBOW, LM.R_ELBOW, LM.L_WRIST, LM.R_WRIST],
    shift,
    0,
  );
  return p;
}

test('postura: inclinação do tronco vira lean em [-1, 1], espelhado e com zona morta', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  let t = 1000;

  // inclinação minúscula (0.005 / 0.2 => 0.025 rad < zona morta de 0.03)
  const tiny = leanPose(pose, 0.005);
  for (let i = 0; i < 30; i += 1) {
    det.update(tiny, null, t);
    t += 33;
  }
  assert.equal(det.getPosture().lean, 0, 'zona morta evita tremer parado');

  // inclina para a esquerda do jogador (ombros para x+) => lean positivo
  const leanLeft = leanPose(pose, 0.06);
  for (let i = 0; i < 30; i += 1) {
    det.update(leanLeft, null, t);
    t += 33;
  }
  const pLeft = det.getPosture();
  // atan2(0.06, 0.2) = 0.2915 rad; (0.2915 - 0.03) * 2.4 ≈ 0.628
  assert.ok(pLeft.lean > 0.55 && pLeft.lean < 0.7, `lean esquerda ~0.63, veio ${pLeft.lean}`);
  assert.ok(Math.abs(pLeft.offsetX) < 0.2, 'inclinar não deve trocar de faixa sozinho');

  // inclina para a direita do jogador => lean negativo (limitado a -1)
  const leanRight = leanPose(pose, -0.1);
  for (let i = 0; i < 30; i += 1) {
    det.update(leanRight, null, t);
    t += 33;
  }
  const pRight = det.getPosture();
  assert.ok(pRight.lean < -0.9 && pRight.lean >= -1, `lean direita ~-1, veio ${pRight.lean}`);

  // volta ao centro: lean zera
  for (let i = 0; i < 40; i += 1) {
    det.update(pose, null, t);
    t += 33;
  }
  assert.equal(det.getPosture().lean, 0);
});

test('chute: joelho sobe até a altura do quadril (perna de apoio esticada)', () => {
  const det = calibratedDetector();
  const pose = standingPose();

  // agachar com os dois joelhos subindo não deve contar como chute
  const squat = clone(pose);
  squat[LM.L_HIP].y = 0.72;
  squat[LM.R_HIP].y = 0.72;
  squat[LM.L_KNEE].y = 0.74;
  squat[LM.R_KNEE].y = 0.74;
  assert.deepEqual(det.update(squat, null, 1000), []);

  // chute com a perna direita: joelho direito sobe, esquerdo continua no chão
  const kick = clone(pose);
  kick[LM.R_KNEE] = { x: 0.62, y: 0.61, z: 0, visibility: 1 };
  kick[LM.R_ANKLE] = { x: 0.64, y: 0.76, z: 0, visibility: 1 };
  assert.deepEqual(det.update(kick, null, 1100), ['kick']);
  // mantendo a perna levantada não repete
  assert.deepEqual(det.update(kick, null, 1200), []);
  // abaixa e repete após cooldown
  det.update(pose, null, 1300);
  assert.deepEqual(det.update(kick, null, 1700), ['kick']);
});

test('soco: punho na altura do ombro e mais próximo da câmera', () => {
  const det = calibratedDetector();
  const pose = standingPose();

  // punho perto do ombro mas SEM profundidade (mão encostada no ombro) não conta
  const noDepth = clone(pose);
  noDepth[LM.R_WRIST] = { x: 0.66, y: 0.44, z: 0, visibility: 1 };
  assert.deepEqual(det.update(noDepth, null, 1000), []);

  // punho empurrado à frente (z menor = mais perto da câmera)
  const punch = clone(pose);
  punch[LM.R_WRIST] = { x: 0.66, y: 0.44, z: -0.2, visibility: 1 };
  assert.deepEqual(det.update(punch, null, 1100), ['punch']);
  assert.deepEqual(det.update(punch, null, 1200), []);
  det.update(pose, null, 1300);
  assert.deepEqual(det.update(punch, null, 1700), ['punch']);

  // também aceita profundidade via world landmarks
  const det2 = calibratedDetector();
  const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const punch2 = clone(pose);
  punch2[LM.L_WRIST] = { x: 0.36, y: 0.44, z: 0, visibility: 1 };
  world[LM.L_SHOULDER].z = 0;
  world[LM.L_WRIST].z = -0.25;
  assert.deepEqual(det2.update(punch2, world, 1100), ['punch']);
});

test('reset limpa calibração, postura e linhas de base', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  const left = clone(pose);
  move(left, ALL_BODY, 0.14, 0);
  for (let i = 0; i < 20; i += 1) det.update(left, null, 1000 + i * 33);
  assert.ok(det.getPosture().offsetX > 0.3);

  det.reset();
  assert.equal(det.isCalibrated(), false);
  assert.deepEqual(det.getPosture(), { offsetX: 0, lean: 0 });
  assert.deepEqual(det.update(pose, null, 5000), []);
});

test('braços levantados para pular não disparam soco acidentalmente', () => {
  const det = calibratedDetector();
  const pose = standingPose();
  const jump = clone(pose);
  jump[LM.L_WRIST] = { x: 0.36, y: 0.08, z: -0.25, visibility: 1 };
  jump[LM.R_WRIST] = { x: 0.64, y: 0.08, z: -0.25, visibility: 1 };
  const actions = det.update(jump, null, 1000);
  assert.deepEqual(actions, ['jump']);
});
