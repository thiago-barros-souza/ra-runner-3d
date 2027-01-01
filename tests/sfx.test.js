import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUSIC_BPM,
  MUSIC_GAIN,
  SFX_GAIN,
  __test__,
  isMuted,
  playSfx,
  setMuted,
  startMusic,
  stopMusic,
  unlockAudio,
} from '../src/game/sfx.js';

function makeParam(initial = 0) {
  const events = [];
  return {
    value: initial,
    events,
    setValueAtTime(value, time) {
      this.value = value;
      events.push({ type: 'set', value, time });
    },
    exponentialRampToValueAtTime(value, time) {
      this.value = value;
      events.push({ type: 'exp', value, time });
    },
    linearRampToValueAtTime(value, time) {
      this.value = value;
      events.push({ type: 'linear', value, time });
    },
    cancelScheduledValues(time) {
      events.push({ type: 'cancel', time });
    },
    setTargetAtTime(value, time, constant) {
      this.value = value;
      events.push({ type: 'target', value, time, constant });
    },
  };
}

function makeNode(kind) {
  return {
    kind,
    connections: [],
    connect(dest) {
      this.connections.push(dest);
      return dest;
    },
    disconnect() {
      this.connections = [];
    },
  };
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.sampleRate = 44100;
    this.destination = makeNode('destination');
    this.created = [];
    this.resumeCalls = 0;
  }

  _track(node) {
    this.created.push(node);
    return node;
  }

  createGain() {
    const node = makeNode('gain');
    node.gain = makeParam(1);
    return this._track(node);
  }

  createOscillator() {
    const node = makeNode('oscillator');
    node.type = 'sine';
    node.frequency = makeParam(440);
    node.started = [];
    node.start = (time) => node.started.push(time);
    node.stop = (time) => node.stopped.push(time);
    node.stopped = [];
    return this._track(node);
  }

  createBiquadFilter() {
    const node = makeNode('filter');
    node.type = 'lowpass';
    node.frequency = makeParam(350);
    return this._track(node);
  }

  createBufferSource() {
    const node = makeNode('buffer');
    node.buffer = null;
    node.start = (time) => node.started.push(time);
    node.stop = (time) => node.stopped.push(time);
    node.started = [];
    node.stopped = [];
    return this._track(node);
  }

  createBuffer(channels, length, sampleRate) {
    return {
      channels,
      length,
      sampleRate,
      getChannelData: () => new Float32Array(length),
    };
  }

  createDynamicsCompressor() {
    const node = makeNode('compressor');
    node.threshold = makeParam(-24);
    node.knee = makeParam(30);
    node.ratio = makeParam(12);
    node.attack = makeParam(0.003);
    node.release = makeParam(0.25);
    return this._track(node);
  }

  resume() {
    this.resumeCalls += 1;
    return Promise.resolve();
  }

  filter(kind) {
    return this.created.filter((node) => node.kind === kind);
  }
}

function setupFakeWindow() {
  const contexts = [];
  class TrackedAudioContext extends FakeAudioContext {
    constructor() {
      super();
      contexts.push(this);
    }
  }
  globalThis.window = { AudioContext: TrackedAudioContext };
  return {
    contexts,
    restore() {
      __test__.reset();
      delete globalThis.window;
    },
  };
}

test('sfx não quebra em ambiente sem WebAudio (Node/SSR)', () => {
  __test__.reset();
  assert.equal(typeof window, 'undefined');
  assert.doesNotThrow(() => playSfx('jump'));
  assert.doesNotThrow(() => startMusic());
  assert.doesNotThrow(() => stopMusic());
  assert.doesNotThrow(() => setMuted(true));
  assert.equal(isMuted(), true);
  assert.doesNotThrow(() => setMuted(false));
  assert.equal(isMuted(), false);
  assert.doesNotThrow(() => unlockAudio());
  assert.equal(__test__.isMusicWanted(), false);
  assert.equal(__test__.getContext(), null);
});

test('efeitos usam barramento amplificado e compressor para não clipar', () => {
  const env = setupFakeWindow();
  try {
    assert.ok(SFX_GAIN > 1, 'ganho dos efeitos deve ser maior que o original');
    playSfx('jump');
    const ctx = env.contexts[0];
    assert.ok(ctx, 'AudioContext criado');
    const compressor = ctx.filter('compressor')[0];
    assert.ok(compressor, 'compressor criado');
    assert.deepEqual(compressor.connections, [ctx.destination]);
    const master = ctx.filter('gain').find((gain) => gain.connections[0]?.kind === 'compressor');
    assert.ok(master, 'master ligado ao compressor');
    const buses = ctx.filter('gain');
    const sfxBus = buses.find((gain) => gain.gain.value === SFX_GAIN);
    assert.ok(sfxBus, 'barramento de efeitos com SFX_GAIN');
    assert.deepEqual(sfxBus.connections, [master]);
    const osc = ctx.filter('oscillator')[0];
    assert.ok(osc, 'oscilador do efeito criado');
    assert.equal(osc.type, 'triangle');
    assert.equal(osc.connections[0].kind, 'gain');
    assert.ok(
      osc.connections[0].connections.includes(sfxBus),
      'efeito ligado ao barramento de SFX',
    );
    assert.ok(osc.stopped[0] > osc.started[0], 'oscilador encerrado');
  } finally {
    env.restore();
  }
});

test('mudo silencia o master e evita criar novos efeitos', () => {
  const env = setupFakeWindow();
  try {
    playSfx('click');
    const ctx = env.contexts[0];
    const master = ctx.filter('gain').find((gain) => gain.connections[0]?.kind === 'compressor');
    const before = ctx.filter('oscillator').length;

    setMuted(true);
    assert.equal(isMuted(), true);
    assert.equal(master.gain.events.at(-1).type, 'target');
    assert.equal(master.gain.events.at(-1).value, 0);
    playSfx('click');
    assert.equal(ctx.filter('oscillator').length, before, 'novo efeito não é criado quando mudo');

    setMuted(false);
    assert.equal(master.gain.events.at(-1).value, 1);
    playSfx('click');
    assert.equal(ctx.filter('oscillator').length, before + 1, 'volta a tocar ao desmutar');
  } finally {
    env.restore();
  }
});

test('trilha de fundo é suave, agenda notas e para ao encerrar', () => {
  const env = setupFakeWindow();
  try {
    assert.ok(MUSIC_BPM >= 80 && MUSIC_BPM <= 120, 'andamento calmo');
    assert.ok(
      MUSIC_GAIN > 0 && MUSIC_GAIN < SFX_GAIN * 0.5,
      'trilha bem mais baixa que os efeitos',
    );

    startMusic();
    const ctx = env.contexts[0];
    assert.ok(ctx, 'AudioContext criado para a trilha');
    assert.equal(__test__.isMusicWanted(), true);
    const master = ctx.filter('gain').find((gain) => gain.connections[0]?.kind === 'compressor');
    const musicBus = ctx
      .filter('gain')
      .find((gain) => gain.gain.events.some((e) => e.value === MUSIC_GAIN));
    assert.ok(musicBus, 'barramento da trilha com fade de entrada');
    assert.deepEqual(musicBus.connections, [master]);

    const firstTimer = __test__.getMusicTimer();
    assert.ok(firstTimer, 'agendador periódico ativo');
    const notesAfterStart = ctx.filter('oscillator').length;
    assert.ok(notesAfterStart >= 5, 'acorde + baixo + arpejo agendados de início');
    assert.ok(
      ctx.filter('oscillator').some((osc) => osc.type === 'triangle'),
      'pad/arpejo suaves em triangle',
    );
    assert.ok(ctx.filter('filter').length > 0, 'filtros suavizam timbres');
    assert.equal(
      ctx.filter('oscillator').every((osc) => osc.stopped[0] > osc.started[0]),
      true,
    );

    startMusic();
    assert.equal(
      __test__.getMusicTimer(),
      firstTimer,
      'não duplica o agendador se já estiver tocando',
    );
    assert.equal(ctx.filter('oscillator').length, notesAfterStart);

    // Avança o relógio e agenda mais um passo do ciclo.
    ctx.currentTime += 1.0;
    __test__.scheduleMusic();
    assert.ok(ctx.filter('oscillator').length > notesAfterStart, 'continua agendando o ciclo');
    assert.ok(ctx.filter('buffer').length > 0, 'chocalho suave presente');

    stopMusic();
    assert.equal(__test__.isMusicWanted(), false);
    assert.equal(__test__.getMusicTimer(), null, 'agendador encerrado');
    const lastFade = musicBus.gain.events.at(-1);
    assert.equal(lastFade.type, 'linear');
    assert.equal(lastFade.value, 0.0001, 'fade de saída da trilha');

    const countAfterStop = ctx.filter('oscillator').length;
    ctx.currentTime += 1.0;
    __test__.scheduleMusic();
    assert.equal(
      ctx.filter('oscillator').length,
      countAfterStop,
      'não agenda nada depois de parar',
    );
  } finally {
    env.restore();
  }
});

test('trilha respeita o modo mudo e retoma quando o som é reativado', () => {
  const env = setupFakeWindow();
  try {
    setMuted(true);
    startMusic();
    const ctx = env.contexts[0];
    assert.equal(__test__.isMusicWanted(), true);
    assert.equal(ctx.filter('oscillator').length, 0, 'nada é agendado enquanto mudo');

    setMuted(false);
    ctx.currentTime += 0.4;
    __test__.scheduleMusic();
    assert.ok(ctx.filter('oscillator').length > 0, 'volta a agendar após desmutar');
  } finally {
    env.restore();
  }
});
