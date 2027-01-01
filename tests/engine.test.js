import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/game/engine.js';
import {
  COUNTDOWN_TIME,
  JUMP_CLEAR_HEIGHT,
  DUCK_DURATION,
  KICK_DURATION,
  PUNCH_DURATION,
  HIT_INVINCIBILITY,
  phaseDistance,
  getPhase,
  LANE_WIDTH,
  SPAWN_Z,
  BODY_LEAN_GAIN,
  BODY_INPUT_TIMEOUT,
} from '../src/game/config.js';

function makeEngine(options = {}) {
  const runs = [];
  const engine = new GameEngine({
    rng: () => 0.5,
    onRunEnd: (run) => {
      runs.push(run);
      return { entry: { id: `run-${runs.length}` }, isNewBestScore: runs.length === 1 };
    },
    ...options,
  });
  return { engine, runs };
}

function step(engine, seconds, dt = 1 / 60) {
  let remaining = seconds;
  while (remaining > 1e-9) {
    const s = Math.min(dt, remaining);
    engine.update(s);
    remaining -= s;
  }
}

/** Inicia e avança o countdown até o estado 'playing' (sem obstáculos gerados). */
function startPlaying(engine) {
  engine.startRun('Testador');
  assert.equal(engine.status, 'countdown');
  step(engine, COUNTDOWN_TIME + 0.05);
  assert.equal(engine.status, 'playing');
  engine.obstacles = [];
  engine.spawnTimer = 999; // controla manualmente nos testes
}

/** Coloca um obstáculo manualmente prestes a colidir. */
function placeObstacle(engine, type, lane, z = -0.5) {
  engine._addObstacle(type, lane);
  const o = engine.obstacles[engine.obstacles.length - 1];
  o.z = z;
  return o;
}

test('começa idle e só aceita entradas após o countdown', () => {
  const { engine } = makeEngine();
  assert.equal(engine.status, 'idle');
  assert.equal(engine.input('jump'), false);

  engine.startRun('Ana');
  assert.equal(engine.status, 'countdown');
  assert.equal(engine.playerName, 'Ana');
  assert.equal(engine.input('jump'), false, 'entradas são ignoradas durante a contagem');
  assert.equal(engine.input('left'), false);

  step(engine, COUNTDOWN_TIME - 0.1);
  assert.equal(engine.status, 'countdown');
  step(engine, 0.2);
  assert.equal(engine.status, 'playing');
});

test('pulo: sobe, atinge o pico e volta ao chão', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  assert.equal(engine.input('jump'), true);
  assert.equal(engine.grounded, false);

  let maxY = 0;
  for (let i = 0; i < 60; i += 1) {
    engine.update(1 / 60);
    maxY = Math.max(maxY, engine.jumpY);
  }
  assert.ok(
    maxY > JUMP_CLEAR_HEIGHT + 0.5,
    `pico do pulo deveria ser alto (foi ${maxY.toFixed(2)})`,
  );
  assert.ok(maxY < 2.2, 'pico do pulo não deve ser exagerado');
  assert.equal(engine.grounded, true, 'deve voltar ao chão em ~0.7s');
  assert.equal(engine.jumpY, 0);

  // Não dá para pular duas vezes no ar
  engine.input('jump');
  engine.update(1 / 60);
  assert.equal(engine.input('jump'), false);
  step(engine, 1.2);
});

test('obstáculo hurdle: sem pulo perde vida; pulando passa ileso e ganha bônus', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  const livesBefore = engine.lives;

  placeObstacle(engine, 'hurdle', 0, -0.4);
  step(engine, 0.1);
  assert.equal(engine.lives, livesBefore - 1, 'bateu no obstáculo baixo');
  assert.ok(engine.invincible > 0);

  // agora pula a tempo
  step(engine, HIT_INVINCIBILITY + 0.1);
  const scoreBefore = engine.score;
  placeObstacle(engine, 'hurdle', 0, -1.2);
  engine.input('jump');
  step(engine, 0.25);
  assert.equal(engine.lives, livesBefore - 1, 'pulou e não perdeu vida');
  assert.ok(engine.score - scoreBefore >= 15, 'ganhou bônus por passar pelo obstáculo');
});

test('obstáculo beam: agachando passa; sem agachar perde vida', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  engine.input('duck');
  placeObstacle(engine, 'beam', 0, -0.6);
  step(engine, 0.1);
  assert.equal(engine.lives, 3, 'agachado passou por baixo');

  step(engine, DUCK_DURATION + 0.2);
  placeObstacle(engine, 'beam', 0, -0.6);
  step(engine, 0.1);
  assert.equal(engine.lives, 2, 'sem agachar bateu na viga');
});

test('obstáculo block: trocar de faixa desvia; ficar na faixa perde vida', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  engine.input('left');
  placeObstacle(engine, 'block', 0, -1.0);
  step(engine, 0.4);
  assert.equal(engine.lives, 3, 'desviou para a esquerda');
  assert.ok(engine.x < -LANE_WIDTH * 0.8);

  step(engine, HIT_INVINCIBILITY + 0.1);
  // muda para a esquerda de novo não é possível (já está no limite), volta para o centro
  engine.input('right');
  placeObstacle(engine, 'block', -1, -1.0);
  step(engine, 0.4);
  assert.equal(engine.lives, 3, 'saiu da faixa do bloqueio');
  assert.ok(Math.abs(engine.x) < 0.2);
});

test('block na mesma faixa causa dano', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  placeObstacle(engine, 'block', 0, -0.5);
  step(engine, 0.1);
  assert.equal(engine.lives, 2);
});

test('chute destrói obstáculo kick próximo na mesma faixa e pontua', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  placeObstacle(engine, 'kick', 0, -1.2);
  placeObstacle(engine, 'kick', 1, -1.2); // outra faixa: não deve ser afetado
  const scoreBefore = engine.score;
  assert.equal(engine.input('kick'), true);
  assert.equal(engine.obstacles.length, 1, 'apenas o da mesma faixa foi destruído');
  assert.equal(engine.obstacles[0].lane, 1);
  assert.equal(engine.stats.destroyed, 1);
  assert.ok(engine.score - scoreBefore >= 50);

  // chute longe demais não destrói
  engine.obstacles = [];
  placeObstacle(engine, 'kick', 0, -30);
  step(engine, KICK_DURATION + 0.05);
  engine.input('kick');
  assert.equal(engine.obstacles.length, 1, 'obstáculo distante não é destruído');
  engine.obstacles = [];
});

test('chute no tempo certo destrói; sem chute e na mesma faixa, perde vida', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  placeObstacle(engine, 'kick', 0, -0.5);
  engine.input('kick');
  step(engine, 0.1);
  assert.equal(engine.obstacles.length, 0, 'destruído ao colidir com chute ativo');
  assert.equal(engine.lives, 3);

  step(engine, KICK_DURATION + 0.1);
  placeObstacle(engine, 'kick', 0, -0.5);
  step(engine, 0.1);
  assert.equal(engine.lives, 2, 'sem chute ativo, bateu');
});

test('soco: mesma lógica do chute, mas só com o tipo punch', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  placeObstacle(engine, 'kick', 0, -1.0);
  engine.input('punch'); // soco não quebra obstáculo de chute
  assert.equal(engine.obstacles.length, 1);
  engine.obstacles = [];
  step(engine, PUNCH_DURATION + 0.05);

  placeObstacle(engine, 'punch', 0, -1.0);
  engine.input('punch');
  assert.equal(engine.obstacles.length, 0);
  assert.equal(engine.stats.destroyed, 1);
});

test('chute/soco também podem ser desviados trocando de faixa', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  engine.input('right');
  placeObstacle(engine, 'punch', 0, -1.2);
  step(engine, 0.4);
  assert.equal(engine.lives, 3);
});

test('invencibilidade após dano impede perda dupla instantânea', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  placeObstacle(engine, 'block', 0, -0.3);
  step(engine, 0.05);
  assert.equal(engine.lives, 2);
  placeObstacle(engine, 'block', 0, -0.3);
  step(engine, 0.05);
  assert.equal(engine.lives, 2, 'ainda invencível');
  step(engine, HIT_INVINCIBILITY + 0.05);
  placeObstacle(engine, 'block', 0, -0.3);
  step(engine, 0.05);
  assert.equal(engine.lives, 1, 'depois da invencibilidade volta a sofrer dano');
});

test('três colisões encerram a corrida e registram o resultado', () => {
  const { engine, runs } = makeEngine();
  startPlaying(engine);
  engine.score = 123;
  for (let i = 0; i < 3; i += 1) {
    placeObstacle(engine, 'block', 0, -0.3);
    step(engine, 0.05);
    if (i < 2) step(engine, HIT_INVINCIBILITY + 0.05);
  }
  assert.equal(engine.status, 'gameover');
  assert.equal(engine.lives, 0);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].victory, false);
  assert.equal(runs[0].name, 'Testador');
  assert.ok(runs[0].score >= 123);
  assert.equal(engine.result.isNewBestScore, true);
  // entradas ignoradas após o fim
  assert.equal(engine.input('jump'), false);
});

test('concluir uma fase avança para a próxima, limpa a pista e dá bônus', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  const scoreBefore = engine.score;
  engine.lives = 2;
  engine.phaseDistance = engine.phaseGoal - 0.05;
  placeObstacle(engine, 'block', 0, -20);

  step(engine, 0.1);
  assert.equal(engine.phase, 2);
  assert.equal(engine.phaseGoal, phaseDistance(2));
  assert.ok(engine.phaseDistance < 1.5, 'distância da nova fase recomeça (levando o excedente)');
  assert.equal(engine.speed, 10.5 + 2 * 0.65, 'velocidade da fase 2');
  assert.equal(engine.lives, 3, 'recupera uma vida ao concluir a fase');
  assert.ok(engine.score - scoreBefore >= 100, 'bônus de fase');
  assert.equal(engine.obstacles.length, 0, 'pista limpa na transição');
  assert.equal(engine.banner.title, 'Fase 2');
  assert.equal(engine.banner.subtitle, getPhase(2).name);
});

test('concluir a fase 12 leva à vitória', () => {
  const { engine, runs } = makeEngine();
  startPlaying(engine);
  engine.phase = 12;
  engine.phaseGoal = phaseDistance(12);
  engine.phaseDistance = engine.phaseGoal - 0.05;
  step(engine, 0.1);
  assert.equal(engine.status, 'victory');
  assert.equal(runs.length, 1);
  assert.equal(runs[0].victory, true);
  assert.equal(runs[0].completedPhases, 12);
});

test('pausa congela o jogo e retomar continua de onde parou', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  const dist = engine.totalDistance;
  engine.pause();
  assert.equal(engine.status, 'paused');
  step(engine, 1);
  assert.equal(engine.totalDistance, dist);
  assert.equal(engine.input('jump'), false);
  engine.resume();
  assert.equal(engine.status, 'playing');
  step(engine, 0.5);
  assert.ok(engine.totalDistance > dist);
});

test('geração aleatória: linhas duplas nunca bloqueiam as três faixas e são alcançáveis', () => {
  for (const forced of [0.0, 0.2, 0.5, 0.9]) {
    const { engine, runs } = makeEngine({ rng: () => forced });
    void runs;
    engine.startRun('Gerador');
    step(engine, COUNTDOWN_TIME + 0.05);
    engine.obstacles = [];
    engine.phase = 12;
    engine.spawnTimer = 0;
    for (let i = 0; i < 30; i += 1) {
      engine.spawnTimer = 0;
      engine.update(1 / 60);
      if (engine.obstacles.length === 0) continue;
      const lanes = new Set(engine.obstacles.filter((o) => o.z < SPAWN_Z + 2).map((o) => o.lane));
      assert.ok(lanes.size <= 2, 'nunca bloqueia as 3 faixas');
      for (const o of engine.obstacles) assert.ok(getPhase(engine.phase).types.includes(o.type));
      // impede colisões para o teste continuar
      engine.obstacles = [];
      engine.lives = 3;
      engine.phaseDistance = 0;
      engine.phase = 12;
      engine.status = 'playing';
    }
  }
});

test('dano não é aplicado quando o obstáculo está em outra faixa', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  placeObstacle(engine, 'hurdle', 1, -0.5);
  placeObstacle(engine, 'beam', -1, -0.5);
  placeObstacle(engine, 'block', 1, -0.5);
  step(engine, 0.1);
  assert.equal(engine.lives, 3);
});

test('cada uma das 12 fases tem cenário, paleta e repertório próprios', () => {
  const scen = new Set();
  const names = new Set();
  for (let p = 1; p <= 12; p += 1) {
    const theme = getPhase(p);
    scen.add(theme.scenery);
    names.add(theme.name);
    assert.ok(theme.types.length >= 2, `fase ${p} deve ter obstáculos`);
    assert.ok(theme.types.includes('hurdle'));
  }
  assert.equal(scen.size, 12);
  assert.equal(names.size, 12);
  assert.ok(phaseDistance(12) > phaseDistance(1));
});

test('runId aumenta a cada corrida e não é zerado por quitToMenu', () => {
  const { engine } = makeEngine();
  assert.equal(engine.runId, 0);
  engine.startRun('Ana');
  assert.equal(engine.runId, 1);
  engine.restart();
  assert.equal(engine.runId, 2);
  engine.quitToMenu();
  assert.equal(engine.runId, 2);
  engine.startRun('Bia');
  assert.equal(engine.runId, 3);
});

test('quitToMenu volta ao estado inicial', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  engine.input('left');
  engine.quitToMenu();
  assert.equal(engine.status, 'idle');
  assert.equal(engine.phase, 1);
  assert.equal(engine.totalDistance, 0);
  assert.equal(engine.lane, 0);
  assert.equal(engine.result, null);
});

test('postura do corpo: deslocar para o lado espelha a faixa com histerese', () => {
  const sfx = [];
  const { engine } = makeEngine({ onSfx: (name) => sfx.push(name) });
  startPlaying(engine);

  // Centro: postura centrada não muda nada
  assert.equal(engine.setBodyInput({ offsetX: 0, lean: 0 }), true);
  assert.equal(engine.lane, 0);

  // Desloca para a esquerda do jogador => faixa -1 (esquerda na tela)
  engine.setBodyInput({ offsetX: 0.6, lean: 0 });
  assert.equal(engine.lane, -1);
  assert.equal(engine.stats.laneChanges, 1);
  assert.equal(engine.pulse.action, 'left');
  assert.equal(sfx.at(-1), 'lane');

  // Histerese: entre EXIT (0.22) e ENTER (0.5) continua na mesma faixa
  engine.setBodyInput({ offsetX: 0.3, lean: 0 });
  assert.equal(engine.lane, -1);
  engine.setBodyInput({ offsetX: 0.45, lean: 0 });
  assert.equal(engine.lane, -1);
  assert.equal(engine.stats.laneChanges, 1);

  // Voltou perto do centro => faixa 0
  engine.setBodyInput({ offsetX: 0.1, lean: 0 });
  assert.equal(engine.lane, 0);
  assert.equal(engine.stats.laneChanges, 2);

  // Direita do jogador => faixa +1
  engine.setBodyInput({ offsetX: -0.7, lean: 0 });
  assert.equal(engine.lane, 1);
  assert.equal(engine.pulse.action, 'right');
  assert.equal(engine.stats.laneChanges, 3);

  // Pequeno deslocamento a partir do centro não troca de faixa
  engine.setBodyInput({ offsetX: 0.1, lean: 0 });
  assert.equal(engine.lane, 0);
  engine.setBodyInput({ offsetX: 0.3, lean: 0 });
  assert.equal(engine.lane, 0);
  assert.equal(engine.stats.laneChanges, 4);
});

test('postura do corpo: cruzamento direto entre os lados', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  engine.setBodyInput({ offsetX: 0.6, lean: 0 });
  assert.equal(engine.lane, -1);
  // Passou de +0.6 para -0.6 direto
  engine.setBodyInput({ offsetX: -0.6, lean: 0 });
  assert.equal(engine.lane, 1);
});

test('postura do corpo: aceita na contagem regressiva e ignorada fora do jogo', () => {
  const { engine } = makeEngine();
  assert.equal(engine.setBodyInput({ offsetX: 0.7, lean: 0 }), false);

  engine.startRun('Ana');
  assert.equal(engine.status, 'countdown');
  assert.equal(engine.setBodyInput({ offsetX: 0.7, lean: 0 }), true);
  assert.equal(engine.lane, -1);
  assert.equal(engine.stats.laneChanges, 0, 'não conta estatística durante a contagem');
  step(engine, COUNTDOWN_TIME + 0.05);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.lane, -1, 'começa já na faixa espelhada');

  engine.pause();
  assert.equal(engine.setBodyInput({ offsetX: -0.8, lean: 1 }), false);
  engine.quitToMenu();
  assert.equal(engine.lane, 0);
  assert.equal(engine._gestureZone, 0);
});

test('postura centrada não briga com teclado/toque', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  engine.setBodyInput({ offsetX: 0.05, lean: 0 });
  assert.equal(engine.lane, 0);

  // teclado ou botão move para a faixa direita
  assert.equal(engine.input('right'), true);
  assert.equal(engine.lane, 1);
  assert.equal(engine.stats.laneChanges, 1);

  // postura continua centrada: não puxa o personagem de volta
  for (let i = 0; i < 30; i += 1) engine.setBodyInput({ offsetX: 0.04, lean: 0 });
  assert.equal(engine.lane, 1);
  assert.equal(engine.stats.laneChanges, 1);
});

test('postura do corpo: inclinação inclina o personagem e volta a zero sem pose (TTL)', () => {
  const { engine } = makeEngine();
  startPlaying(engine);

  engine.setBodyInput({ offsetX: 0, lean: 1 });
  step(engine, 0.25);
  assert.ok(engine.lean > 0.2, `inclinação positiva (esquerda na tela), veio ${engine.lean}`);
  assert.ok(engine.lean <= BODY_LEAN_GAIN + 1e-6, 'limitada pelo ganho');

  // mantendo a pose, continua inclinado
  for (let i = 0; i < 10; i += 1) {
    engine.update(1 / 60);
    engine.setBodyInput({ offsetX: 0, lean: 1 });
  }
  assert.ok(engine.lean > 0.2);

  // mantendo a pose por 0.5 s (menos que o timeout) não perde a inclinação
  step(engine, 0.5);
  engine.setBodyInput({ offsetX: 0, lean: 1 });
  assert.ok(engine.lean > 0.2, 'inclinação mantida enquanto a pose chega');

  // sem novas poses por mais que o timeout, volta ao centro
  step(engine, BODY_INPUT_TIMEOUT + 0.3);
  assert.ok(Math.abs(engine.lean) < 0.05, `lean zera após o TTL, veio ${engine.lean}`);

  // inclinação negativa (direita do jogador)
  engine.setBodyInput({ offsetX: 0, lean: -1 });
  step(engine, 0.25);
  assert.ok(engine.lean < -0.2, `inclinação negativa (direita na tela), veio ${engine.lean}`);

  // pausa limpa a inclinação
  engine.pause();
  assert.equal(engine.bodyLean, 0);
  assert.equal(engine.bodyTtl, 0);
});

test('postura do corpo: inclinação zera ao terminar a corrida', () => {
  const { engine } = makeEngine();
  startPlaying(engine);
  engine.setBodyInput({ offsetX: 0, lean: 1 });
  step(engine, 0.25);
  assert.ok(engine.lean > 0.1);
  engine._finishRun(false);
  assert.equal(engine.lean, 0);
  assert.equal(engine.bodyLean, 0);
  assert.equal(engine.bodyTtl, 0);
});
