// Configuração central do jogo: constantes, ações, fases e temas visuais.

export const LANE_WIDTH = 2.2;
export const LANES = [-1, 0, 1];
export const MAX_LIVES = 3;
export const TOTAL_PHASES = 12;
export const SPAWN_Z = -72;
export const DESPAWN_Z = 5;
export const PLAYER_Z = 0;

// Física do pulo (unidades do mundo ≈ metros)
export const GRAVITY = 30;
export const JUMP_VELOCITY = 10.4; // pico ≈ 1.8m, ~0.7s no ar
export const JUMP_CLEAR_HEIGHT = 0.65; // altura mínima para passar por cima de um obstáculo

export const DUCK_DURATION = 0.85;
export const KICK_DURATION = 0.5;
export const PUNCH_DURATION = 0.5;
export const HIT_INVINCIBILITY = 1.6;
export const COUNTDOWN_TIME = 2.6;

// Controle pelo corpo (espelho): o deslocamento lateral e a inclinação do
// jogador movem/inclinam o personagem continuamente. A faixa usa histerese
// (entra com BODY_LANE_ENTER, só volta com BODY_LANE_EXIT) para não tremer.
export const BODY_LANE_ENTER = 0.5;
export const BODY_LANE_EXIT = 0.22;
export const BODY_LEAN_GAIN = 0.42;
// s sem nova pose para a inclinação voltar a zero (folga para máquinas lentas,
// onde a detecção de pose roda a ~1–2 Hz)
export const BODY_INPUT_TIMEOUT = 1.2;

export const ACTIONS = ['jump', 'duck', 'left', 'right', 'kick', 'punch'];

export const ACTION_LABELS = {
  jump: 'Pular',
  duck: 'Agachar',
  left: 'Esquerda',
  right: 'Direita',
  kick: 'Chute',
  punch: 'Soco',
};

export const ACTION_KEYS = {
  jump: '↑ / Espaço',
  duck: '↓ / S',
  left: '← / A',
  right: '→ / D',
  kick: 'K',
  punch: 'J',
};

export const ACTION_HINTS = {
  jump: 'Levante os dois braços acima da cabeça',
  duck: 'Abaixe o corpo (agachar)',
  left: 'Desloque o corpo para a esquerda',
  right: 'Desloque o corpo para a direita',
  kick: 'Levante um joelho (chute)',
  punch: 'Empurre um punho à frente do ombro',
};

// Rótulos dos controles de toque (celular/tablet)
export const ACTION_TOUCH = {
  jump: 'Pular',
  duck: 'Agachar',
  left: '◀ Esq.',
  right: 'Dir. ▶',
  kick: 'Chute',
  punch: 'Soco',
};

// Lembretes dos botões de toque (usados na pausa em celular/tablet)
export const ACTION_TOUCH_HINTS = {
  jump: 'Toque em Pular',
  duck: 'Segure Agachar',
  left: 'Toque em ◀ Esq.',
  right: 'Toque em Dir. ▶',
  kick: 'Toque em Chute',
  punch: 'Toque em Soco',
};

// Tipos de obstáculo e como vencê-los
// hurdle -> pular | beam -> agachar | block -> trocar de faixa
// kick   -> chutar (ou desviar) | punch -> socar (ou desviar)
export const OBSTACLE_TYPES = {
  hurdle: { label: 'Pular', color: '#ffb703', counter: 'jump' },
  beam: { label: 'Agachar', color: '#ff5d8f', counter: 'duck' },
  block: { label: 'Desviar', color: '#8d99ae', counter: 'dodge' },
  kick: { label: 'Chutar', color: '#f77f00', counter: 'kick' },
  punch: { label: 'Socar', color: '#ef233c', counter: 'punch' },
};

export const SCORE = {
  meter: 1,
  clear: 15,
  destroy: 50,
  phase: 100,
};

export function phaseDistance(phase) {
  return 100 + phase * 20; // fase 1: 120m ... fase 12: 340m
}

export function phaseSpeed(phase) {
  return 10.5 + phase * 0.65; // fase 1: 11.15 m/s ... fase 12: 18.3 m/s
}

// 12 fases — cada uma com cenário, paleta e repertório de obstáculos próprios.
export const PHASES = [
  {
    id: 1,
    name: 'Parque da Aurora',
    tagline: 'Um despertar entre árvores e flores',
    scenery: 'park',
    skyTop: '#5aa9e6',
    skyBottom: '#ffd6a5',
    fog: '#cfe3f5',
    ground: '#5fa85a',
    road: '#b9a58a',
    lane: '#f6efe3',
    accent: '#ffb703',
    types: ['hurdle', 'block', 'hurdle'],
  },
  {
    id: 2,
    name: 'Praia Tropical',
    tagline: 'Areia quente e brisa do mar',
    scenery: 'beach',
    skyTop: '#3ec6e0',
    skyBottom: '#b8f2f5',
    fog: '#c9f0f2',
    ground: '#f2d9a0',
    road: '#e7c784',
    lane: '#fff6dd',
    accent: '#ff6b6b',
    types: ['hurdle', 'beam', 'block', 'hurdle'],
  },
  {
    id: 3,
    name: 'Cidade Neon',
    tagline: 'Luzes roxas e arranha-céus',
    scenery: 'city',
    skyTop: '#140b2e',
    skyBottom: '#4a1e6e',
    fog: '#2a1650',
    ground: '#1a1330',
    road: '#2b2145',
    lane: '#00f5d4',
    accent: '#ff2e97',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch'],
  },
  {
    id: 4,
    name: 'Deserto Escaldante',
    tagline: 'Cactos, dunas e sol a pino',
    scenery: 'desert',
    skyTop: '#f7a440',
    skyBottom: '#ffe2a8',
    fog: '#f8d49a',
    ground: '#e0b26a',
    road: '#cf9a52',
    lane: '#fff1cf',
    accent: '#e76f51',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'hurdle'],
  },
  {
    id: 5,
    name: 'Floresta Encantada',
    tagline: 'Cogumelos brilhantes na névoa',
    scenery: 'forest',
    skyTop: '#0b3d3a',
    skyBottom: '#2d8a7a',
    fog: '#1f6f66',
    ground: '#1f5a44',
    road: '#4b6b55',
    lane: '#b8f2c9',
    accent: '#a7f432',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'beam'],
  },
  {
    id: 6,
    name: 'Montanha Nevada',
    tagline: 'Pinheiros cobertos de neve',
    scenery: 'snow',
    skyTop: '#8fb8de',
    skyBottom: '#eaf4ff',
    fog: '#dbe9f7',
    ground: '#f1f7fd',
    road: '#c9d8e8',
    lane: '#ffffff',
    accent: '#4cc9f0',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'hurdle', 'beam'],
  },
  {
    id: 7,
    name: 'Vulcão de Fogo',
    tagline: 'Rochas quentes e rios de lava',
    scenery: 'volcano',
    skyTop: '#2b0f0f',
    skyBottom: '#a8321a',
    fog: '#5c1f14',
    ground: '#3a2320',
    road: '#4d2c25',
    lane: '#ff9f1c',
    accent: '#ff4d00',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'block', 'kick'],
  },
  {
    id: 8,
    name: 'Espaço Sideral',
    tagline: 'Planetas e estrelas ao seu redor',
    scenery: 'space',
    skyTop: '#050418',
    skyBottom: '#1b1f5c',
    fog: '#101338',
    ground: '#161a3a',
    road: '#262b5c',
    lane: '#8be9fd',
    accent: '#bd93f9',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'beam', 'punch'],
  },
  {
    id: 9,
    name: 'Cidade Futurista',
    tagline: 'Torres flutuantes e hologramas',
    scenery: 'future',
    skyTop: '#0a1a2f',
    skyBottom: '#2a7ea8',
    fog: '#173f5a',
    ground: '#12314a',
    road: '#1d4767',
    lane: '#7df9ff',
    accent: '#00ffc8',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'block', 'hurdle'],
  },
  {
    id: 10,
    name: 'Templo Perdido',
    tagline: 'Ruínas antigas na selva dourada',
    scenery: 'temple',
    skyTop: '#3d5a2a',
    skyBottom: '#d9c27a',
    fog: '#8f8a55',
    ground: '#5d6b38',
    road: '#8a7a55',
    lane: '#ffe8a3',
    accent: '#ffd166',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'kick', 'beam'],
  },
  {
    id: 11,
    name: 'Fábrica de Doces',
    tagline: 'Chocolate, pirulitos e algodão-doce',
    scenery: 'candy',
    skyTop: '#ff9ecb',
    skyBottom: '#ffe5f1',
    fog: '#ffd0e4',
    ground: '#f7c7dd',
    road: '#c98a6b',
    lane: '#fff0f6',
    accent: '#ff5fa2',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'punch', 'hurdle'],
  },
  {
    id: 12,
    name: 'Dimensão Arco-Íris',
    tagline: 'O desafio final entre cristais cósmicos',
    scenery: 'rainbow',
    skyTop: '#1b0b3a',
    skyBottom: '#ff7ad9',
    fog: '#6b3fa0',
    ground: '#3a1f63',
    road: '#5b2f8f',
    lane: '#ffe66d',
    accent: '#7cf5ff',
    types: ['hurdle', 'beam', 'block', 'kick', 'punch', 'kick', 'punch', 'block'],
  },
];

export function getPhase(phase) {
  return PHASES[Math.min(Math.max(phase, 1), TOTAL_PHASES) - 1];
}
