// Persistência local (localStorage) e de sessão (sessionStorage).
// Todo acesso é protegido contra ambientes sem storage (modo privado, SSR, testes).

const LOCAL_KEYS = {
  profile: 'ra-runner-3d:profile',
  ranking: 'ra-runner-3d:ranking',
  settings: 'ra-runner-3d:settings',
};

const SESSION_KEYS = {
  session: 'ra-runner-3d:session',
};

const MAX_RANKING = 20;

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function readLocal(key, fallback) {
  try {
    return safeParse(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage indisponível ou cheio: ignora */
  }
}

function readSession(key, fallback) {
  try {
    return safeParse(window.sessionStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

function writeSession(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignora */
  }
}

function sanitizeName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 20);
}

export function getProfile() {
  const profile = readLocal(LOCAL_KEYS.profile, null);
  if (!profile || typeof profile !== 'object') {
    return { name: '', totalRuns: 0, bestScore: 0, bestPhase: 0, bestDistance: 0 };
  }
  return {
    name: sanitizeName(profile.name),
    totalRuns: Number(profile.totalRuns) || 0,
    bestScore: Number(profile.bestScore) || 0,
    bestPhase: Number(profile.bestPhase) || 0,
    bestDistance: Number(profile.bestDistance) || 0,
  };
}

export function saveProfile(partial) {
  const next = { ...getProfile(), ...partial };
  if (next.name !== undefined) next.name = sanitizeName(next.name);
  writeLocal(LOCAL_KEYS.profile, next);
  return next;
}

export function getSettings() {
  const settings = readLocal(LOCAL_KEYS.settings, null);
  return {
    muted: Boolean(settings?.muted),
  };
}

export function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  writeLocal(LOCAL_KEYS.settings, next);
  return next;
}

export function getLocalRanking() {
  const ranking = readLocal(LOCAL_KEYS.ranking, []);
  return Array.isArray(ranking) ? ranking.filter(isValidEntry) : [];
}

export function getSession() {
  const session = readSession(SESSION_KEYS.session, null);
  if (!session || typeof session !== 'object') {
    return { startedAt: Date.now(), runs: [] };
  }
  return {
    startedAt: Number(session.startedAt) || Date.now(),
    runs: Array.isArray(session.runs) ? session.runs.filter(isValidEntry) : [],
  };
}

export function getSessionRanking() {
  return sortRanking(getSession().runs);
}

function isValidEntry(entry) {
  return (
    entry &&
    typeof entry === 'object' &&
    typeof entry.name === 'string' &&
    Number.isFinite(entry.score)
  );
}

function sortRanking(runs) {
  return [...runs].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.distance !== a.distance) return b.distance - a.distance;
    return (a.finishedAt ?? 0) - (b.finishedAt ?? 0);
  });
}

/**
 * Registra uma corrida concluída (vitória ou derrota) no ranking da sessão e no ranking local.
 * Retorna informações sobre recordes para a tela de fim de jogo.
 */
export function recordRun(run) {
  const profile = getProfile();
  const name = sanitizeName(run.name) || 'Jogador';
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    score: Math.max(0, Math.round(Number(run.score) || 0)),
    distance: Math.max(0, Math.round(Number(run.distance) || 0)),
    phase: Math.max(1, Math.round(Number(run.phase) || 1)),
    completedPhases: Math.max(0, Math.round(Number(run.completedPhases) || 0)),
    victory: Boolean(run.victory),
    finishedAt: Date.now(),
  };

  // Sessão (ranking da aba/navegador atual)
  const session = getSession();
  session.runs = [...session.runs, entry].slice(-50);
  writeSession(SESSION_KEYS.session, session);

  // Ranking local (persistente)
  const ranking = sortRanking([...getLocalRanking(), entry]).slice(0, MAX_RANKING);
  writeLocal(LOCAL_KEYS.ranking, ranking);

  // Perfil / recordes
  const isNewBestScore = entry.score > profile.bestScore;
  const isNewBestPhase = entry.phase > profile.bestPhase;
  const isNewBestDistance = entry.distance > profile.bestDistance;
  const nextProfile = saveProfile({
    name,
    totalRuns: profile.totalRuns + 1,
    bestScore: Math.max(profile.bestScore, entry.score),
    bestPhase: Math.max(profile.bestPhase, entry.phase),
    bestDistance: Math.max(profile.bestDistance, entry.distance),
  });

  return {
    entry,
    profile: nextProfile,
    isNewBestScore,
    isNewBestPhase,
    isNewBestDistance,
  };
}

/** Usado apenas em testes para limpar o estado persistido. */
export function _resetStorageForTests() {
  try {
    window.localStorage.removeItem(LOCAL_KEYS.profile);
    window.localStorage.removeItem(LOCAL_KEYS.ranking);
    window.localStorage.removeItem(LOCAL_KEYS.settings);
    window.sessionStorage.removeItem(SESSION_KEYS.session);
  } catch {
    /* ignora */
  }
}
