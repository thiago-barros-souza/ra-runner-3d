import test from 'node:test';
import assert from 'node:assert/strict';

// Mock mínimo de localStorage/sessionStorage para rodar no Node
function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _dump: () => Object.fromEntries(map),
  };
}

globalThis.window = { localStorage: makeStorage(), sessionStorage: makeStorage() };
const {
  getProfile,
  saveProfile,
  getSettings,
  saveSettings,
  getLocalRanking,
  getSessionRanking,
  recordRun,
  _resetStorageForTests,
} = await import('../src/game/storage.js');

test.beforeEach(() => _resetStorageForTests());

test('perfil: salva nome sanitizado e recordes persistentes', () => {
  assert.deepEqual(getProfile(), {
    name: '',
    totalRuns: 0,
    bestScore: 0,
    bestPhase: 0,
    bestDistance: 0,
  });
  saveProfile({ name: '  Ana   Maria  ' });
  assert.equal(getProfile().name, 'Ana Maria');
  saveProfile({ bestScore: 500, totalRuns: 2 });
  const profile = getProfile();
  assert.equal(profile.name, 'Ana Maria');
  assert.equal(profile.bestScore, 500);
  assert.equal(profile.totalRuns, 2);
});

test('configuração de som persiste', () => {
  assert.deepEqual(getSettings(), { muted: false });
  saveSettings({ muted: true });
  assert.deepEqual(getSettings(), { muted: true });
});

test('storage corrompido ou indisponível não quebra', () => {
  window.localStorage.setItem('ra-runner-3d:profile', '{json quebrado');
  window.localStorage.setItem('ra-runner-3d:ranking', 'não é array');
  window.sessionStorage.setItem('ra-runner-3d:session', '123');
  assert.equal(getProfile().name, '');
  assert.deepEqual(getLocalRanking(), []);
  assert.deepEqual(getSessionRanking(), []);

  const original = globalThis.window;
  globalThis.window = {};
  try {
    assert.equal(getProfile().name, '');
    assert.deepEqual(getSessionRanking(), []);
    const res = recordRun({
      name: 'Sem Storage',
      score: 10,
      distance: 5,
      phase: 1,
      completedPhases: 0,
    });
    assert.equal(res.entry.score, 10);
    assert.equal(res.isNewBestScore, true);
  } finally {
    globalThis.window = original;
  }
});

test('recordRun registra na sessão e no ranking local, ordenado por pontuação', () => {
  const r1 = recordRun({ name: 'Ana', score: 300, distance: 100, phase: 2, completedPhases: 1 });
  const r2 = recordRun({ name: 'Bia', score: 900, distance: 400, phase: 5, completedPhases: 4 });
  const r3 = recordRun({ name: 'Caio', score: 900, distance: 450, phase: 5, completedPhases: 4 });

  assert.equal(r1.isNewBestScore, true);
  assert.equal(r2.isNewBestScore, true);
  assert.equal(r2.isNewBestPhase, true);
  assert.equal(r3.isNewBestScore, false);
  assert.equal(r3.isNewBestDistance, true);

  const local = getLocalRanking();
  assert.deepEqual(
    local.map((e) => e.name),
    ['Caio', 'Bia', 'Ana'],
  );
  const session = getSessionRanking();
  assert.deepEqual(
    session.map((e) => e.name),
    ['Caio', 'Bia', 'Ana'],
  );

  const profile = getProfile();
  assert.equal(profile.name, 'Caio');
  assert.equal(profile.totalRuns, 3);
  assert.equal(profile.bestScore, 900);
  assert.equal(profile.bestDistance, 450);
  assert.equal(profile.bestPhase, 5);
});

test('ranking local é limitado a 20 entradas e a sessão é separada do local', () => {
  for (let i = 0; i < 25; i += 1) {
    recordRun({ name: `P${i}`, score: i, distance: i, phase: 1, completedPhases: 0 });
  }
  const local = getLocalRanking();
  assert.equal(local.length, 20);
  assert.equal(local[0].score, 24);
  assert.equal(local[19].score, 5);
  assert.equal(getSessionRanking().length, 25);

  // limpar a sessão não apaga os recordes locais
  window.sessionStorage.clear();
  assert.equal(getSessionRanking().length, 0);
  assert.equal(getLocalRanking().length, 20);
});

test('entradas inválidas são filtradas e campos são normalizados', () => {
  const res = recordRun({ name: '  ', score: -50, distance: 'abc', phase: 0, completedPhases: -2 });
  assert.equal(res.entry.name, 'Jogador');
  assert.equal(res.entry.score, 0);
  assert.equal(res.entry.distance, 0);
  assert.equal(res.entry.phase, 1);
  assert.equal(res.entry.completedPhases, 0);
  assert.equal(res.entry.victory, false);
});
