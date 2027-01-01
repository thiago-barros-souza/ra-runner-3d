// Efeitos sonoros e trilha de fundo sintetizados com WebAudio (sem arquivos de áudio).
// Os efeitos usam um barramento com ganho próprio (SFX_GAIN) e a trilha um
// barramento suave (MUSIC_GAIN); ambos passam por um compressor para não clipar.

const SFX_GAIN = 1.75;
const MUSIC_GAIN = 0.62;

// Trilha suave em compasso 4/4 a 100 BPM: acordes em sustain, arpejo leve,
// baixo discreto e um chocalho bem baixo. O ciclo dura 4 compassos (9,6 s).
const MUSIC_BPM = 100;
const MUSIC_STEPS_PER_BAR = 8; // colcheias
const MUSIC_CHORDS = [
  { root: 130.81, notes: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
  { root: 110.0, notes: [220.0, 261.63, 329.63, 392.0] }, // Am7
  { root: 87.31, notes: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
  { root: 98.0, notes: [196.0, 246.94, 293.66, 329.63] }, // G6
];
const MUSIC_ARP = [0, 2, 1, 3, null, 2, 3, 1];
const MUSIC_STEP_DURATION = 60 / MUSIC_BPM / 2;
const MUSIC_TOTAL_STEPS = MUSIC_CHORDS.length * MUSIC_STEPS_PER_BAR;
const MUSIC_LOOKAHEAD = 0.35;
const MUSIC_TIMER_MS = 120;

let ctx = null;
let muted = false;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuffer = null;

let musicWanted = false;
let musicTimer = null;
let musicStep = 0;
let musicNextTime = 0;

function ensureGraph(audio) {
  if (master) return;

  master = audio.createGain();
  master.gain.value = muted ? 0 : 1;

  if (typeof audio.createDynamicsCompressor === 'function') {
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;
    master.connect(compressor);
    compressor.connect(audio.destination);
  } else {
    master.connect(audio.destination);
  }

  sfxBus = audio.createGain();
  sfxBus.gain.value = SFX_GAIN;
  sfxBus.connect(master);

  musicBus = audio.createGain();
  musicBus.gain.value = 0.0001;
  musicBus.connect(master);
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
  }
  if (ctx) {
    ensureGraph(ctx);
    if (ctx.state === 'suspended') {
      const resumed = ctx.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
  }
  return ctx;
}

function connectWithFilter(audio, source, filterFreq, target) {
  if (!filterFreq || typeof audio.createBiquadFilter !== 'function') {
    source.connect(target);
    return;
  }
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  source.connect(filter);
  filter.connect(target);
}

function tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.08, delay = 0) {
  const audio = getCtx();
  if (!audio || muted || !sfxBus) return;
  const t0 = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t0);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(sfxBus);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

// Notas com ataque e cauda longos (pads e baixo da trilha).
function sustainNote(
  freq,
  start,
  duration,
  { type = 'triangle', volume = 0.02, attack = 0.4, hold = 1.6, filterFreq = 0 } = {},
) {
  if (!ctx || !musicBus) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.setValueAtTime(volume, start + Math.max(attack, hold));
  gain.gain.linearRampToValueAtTime(0.0001, start + duration);
  connectWithFilter(ctx, osc, filterFreq, gain);
  gain.connect(musicBus);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

// Notas curtas e percussivas (arpejo da trilha).
function pluckNote(
  freq,
  start,
  duration,
  { type = 'triangle', volume = 0.02, filterFreq = 0 } = {},
) {
  if (!ctx || !musicBus) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  connectWithFilter(ctx, osc, filterFreq, gain);
  gain.connect(musicBus);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function getNoiseBuffer(audio) {
  if (noiseBuffer) return noiseBuffer;
  if (typeof audio.createBuffer !== 'function') return null;
  const length = Math.max(1, Math.floor(audio.sampleRate * 0.2));
  noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function shaker(start, volume = 0.011) {
  if (!ctx || !musicBus) return;
  if (typeof ctx.createBufferSource !== 'function') return;
  const buffer = getNoiseBuffer(ctx);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  const end = start + 0.05;

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(gain);

  if (typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5200;
    gain.connect(filter);
    filter.connect(musicBus);
  } else {
    gain.connect(musicBus);
  }
  source.start(start);
  source.stop(end + 0.02);
}

function scheduleMusicStep(step, start) {
  if (!ctx || muted) return;
  const bar = Math.floor(step / MUSIC_STEPS_PER_BAR) % MUSIC_CHORDS.length;
  const pos = step % MUSIC_STEPS_PER_BAR;
  const chord = MUSIC_CHORDS[bar];
  const barDuration = MUSIC_STEP_DURATION * MUSIC_STEPS_PER_BAR;

  if (pos === 0) {
    for (const freq of chord.notes) {
      sustainNote(freq, start, barDuration + 0.7, {
        type: 'triangle',
        volume: 0.02,
        attack: 0.45,
        hold: barDuration - 0.35,
        filterFreq: 780,
      });
    }
    sustainNote(chord.root, start, 0.68, {
      type: 'sine',
      volume: 0.05,
      attack: 0.03,
      hold: 0.18,
      filterFreq: 420,
    });
  }

  if (pos === 4) {
    sustainNote(chord.root * 1.5, start, 0.5, {
      type: 'sine',
      volume: 0.035,
      attack: 0.03,
      hold: 0.12,
      filterFreq: 480,
    });
  }

  const arpIndex = MUSIC_ARP[pos];
  if (arpIndex !== null) {
    pluckNote(chord.notes[arpIndex] * 2, start, 0.32, {
      type: 'triangle',
      volume: pos % 2 === 0 ? 0.02 : 0.015,
      filterFreq: 2100,
    });
  }

  if (pos % 2 === 1) shaker(start, 0.01);
}

function scheduleMusic() {
  if (!musicWanted || !ctx) return;
  const now = ctx.currentTime;
  if (musicNextTime < now - 0.1) musicNextTime = now + 0.05;
  while (musicNextTime < now + MUSIC_LOOKAHEAD) {
    scheduleMusicStep(musicStep, musicNextTime);
    musicStep = (musicStep + 1) % MUSIC_TOTAL_STEPS;
    musicNextTime += MUSIC_STEP_DURATION;
  }
}

const SOUNDS = {
  jump: () => tone(320, 640, 0.18, 'triangle', 0.08),
  land: () => tone(140, 70, 0.09, 'sine', 0.05),
  duck: () => tone(300, 170, 0.14, 'sine', 0.06),
  lane: () => tone(480, 380, 0.08, 'triangle', 0.05),
  kick: () => tone(220, 90, 0.16, 'sawtooth', 0.06),
  punch: () => tone(260, 110, 0.14, 'square', 0.045),
  destroy: () => {
    tone(520, 180, 0.2, 'square', 0.06);
    tone(880, 1320, 0.16, 'triangle', 0.05, 0.04);
  },
  clear: () => tone(660, 880, 0.1, 'triangle', 0.05),
  dodge: () => tone(520, 700, 0.09, 'sine', 0.05),
  hit: () => {
    tone(180, 60, 0.28, 'sawtooth', 0.09);
    tone(120, 50, 0.3, 'square', 0.05, 0.02);
  },
  phase: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.06, i * 0.09));
  },
  victory: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.07, i * 0.11));
  },
  gameover: () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, f, 0.24, 'sine', 0.07, i * 0.13));
  },
  click: () => tone(700, 900, 0.05, 'triangle', 0.04),
  countdown: () => tone(600, 600, 0.09, 'triangle', 0.05),
  go: () => tone(900, 1200, 0.16, 'triangle', 0.07),
};

export function playSfx(name) {
  if (muted) return;
  const fn = SOUNDS[name];
  if (fn) fn();
}

/** Inicia (ou retoma do começo) a trilha de fundo durante a corrida. */
export function startMusic() {
  const audio = getCtx();
  if (!audio || !musicBus || musicWanted) return;
  musicWanted = true;
  musicStep = 0;
  musicNextTime = audio.currentTime + 0.08;
  const now = audio.currentTime;
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
  musicBus.gain.linearRampToValueAtTime(MUSIC_GAIN, now + 0.6);
  scheduleMusic();
  musicTimer = setInterval(scheduleMusic, MUSIC_TIMER_MS);
}

/** Encerra a trilha de fundo com um fade curto. */
export function stopMusic() {
  if (!musicWanted) return;
  musicWanted = false;
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (ctx && musicBus) {
    const now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
    musicBus.gain.linearRampToValueAtTime(0.0001, now + 0.35);
  }
}

export function setMuted(value) {
  muted = Boolean(value);
  if (ctx && master) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.025);
  }
  // Ao reativar o som por um toque/clique, garante que o contexto retome
  // (em celulares o AudioContext pode ter sido criado suspenso).
  if (!muted && ctx && ctx.state === 'suspended') {
    const resumed = ctx.resume();
    if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
  }
}

export function isMuted() {
  return muted;
}

/** Desbloqueia o AudioContext no primeiro gesto do usuário. */
export function unlockAudio() {
  getCtx();
}

/** Diagnóstico do estado do áudio (usado em testes automatizados). */
export function getAudioDebugInfo() {
  return {
    contextState: ctx ? ctx.state : 'none',
    muted,
    musicPlaying: musicWanted,
    musicStep,
    masterGain: master ? master.gain.value : null,
    musicGain: musicBus ? musicBus.gain.value : null,
    sfxGain: sfxBus ? sfxBus.gain.value : null,
  };
}

export { SFX_GAIN, MUSIC_GAIN, MUSIC_BPM };

// Expostos para testes unitários em Node (sem WebAudio real).
export const __test__ = {
  reset() {
    stopMusic();
    ctx = null;
    master = null;
    sfxBus = null;
    musicBus = null;
    noiseBuffer = null;
    muted = false;
  },
  scheduleMusicStep,
  scheduleMusic,
  getContext: () => ctx,
  isMusicWanted: () => musicWanted,
  getMusicStep: () => musicStep,
  getMusicTimer: () => musicTimer,
};
