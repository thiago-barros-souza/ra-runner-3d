// Motor do jogo — JavaScript puro (sem React), para ser testável e previsível.
// A cena 3D lê posições diretamente do motor a cada frame; a HUD usa getSnapshot().

import {
  LANE_WIDTH,
  LANES,
  MAX_LIVES,
  TOTAL_PHASES,
  SPAWN_Z,
  DESPAWN_Z,
  GRAVITY,
  JUMP_VELOCITY,
  JUMP_CLEAR_HEIGHT,
  DUCK_DURATION,
  KICK_DURATION,
  PUNCH_DURATION,
  HIT_INVINCIBILITY,
  COUNTDOWN_TIME,
  BODY_LANE_ENTER,
  BODY_LANE_EXIT,
  BODY_LEAN_GAIN,
  BODY_INPUT_TIMEOUT,
  OBSTACLE_TYPES,
  SCORE,
  phaseDistance,
  phaseSpeed,
  getPhase,
} from './config.js';

const MAX_PARTICLES = 90;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export class GameEngine {
  constructor(options = {}) {
    this.rng = options.rng || Math.random;
    this.onRunEnd = options.onRunEnd || null;
    this.onSfx = options.onSfx || null;

    this._listeners = new Set();
    this._snapshot = null;
    this._bumpQueued = false;

    // Assinatura estável para useSyncExternalStore
    this.subscribe = (listener) => {
      this._listeners.add(listener);
      return () => this._listeners.delete(listener);
    };
    this.getSnapshot = () => {
      if (!this._snapshot) this._snapshot = this._buildSnapshot();
      return this._snapshot;
    };

    this.runId = 0;
    this._resetAll();
    this.status = 'idle';
    this._bump();
  }

  // ---------------------------------------------------------------------------
  // Estado
  // ---------------------------------------------------------------------------

  _resetAll() {
    this.status = 'idle';
    this.prevStatus = 'idle';
    this.playerName = '';
    this.phase = 1;
    this.phaseGoal = phaseDistance(1);
    this.phaseDistance = 0;
    this.totalDistance = 0;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.speed = phaseSpeed(1);

    // Corredor
    this.lane = 0;
    this.x = 0;
    this.lean = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.grounded = true;
    this.duckTimer = 0;
    this.kickTimer = 0;
    this.punchTimer = 0;
    this.invincible = 0;
    this.hitTimer = 0;
    this.shake = 0;

    // Postura do corpo (pose contínua): deslocamento lateral, inclinação e
    // zona de faixa atual (-1 esquerda, 0 centro, +1 direita).
    this.bodyOffsetX = 0;
    this.bodyLean = 0;
    this.bodyTtl = 0;
    this._gestureZone = 0;

    // Mundo
    this.obstacles = [];
    this.nextObstacleId = 1;
    this.obstaclesVersion = 0;
    this.spawnTimer = 1.2;
    this.particles = [];
    this.nextParticleId = 1;

    // UI
    this.countdown = 0;
    this.banner = null;
    this.bannerId = 0;
    this.pulse = null;
    this.pulseId = 0;
    this.hudTimer = 0;

    this.stats = {
      jumps: 0,
      ducks: 0,
      laneChanges: 0,
      kicks: 0,
      punches: 0,
      destroyed: 0,
      hits: 0,
      cleared: 0,
    };
    this.result = null;
  }

  _buildSnapshot() {
    const theme = getPhase(this.phase);
    return {
      status: this.status,
      runId: this.runId,
      playerName: this.playerName,
      phase: this.phase,
      phaseName: theme.name,
      phaseTagline: theme.tagline,
      totalDistance: Math.floor(this.totalDistance),
      phaseDistance: Math.floor(this.phaseDistance),
      phaseGoal: this.phaseGoal,
      progress: clamp(this.phaseDistance / this.phaseGoal, 0, 1),
      score: Math.floor(this.score),
      lives: this.lives,
      maxLives: MAX_LIVES,
      speed: this.speed,
      countdown: this.countdown,
      banner: this.banner,
      pulse: this.pulse,
      obstaclesVersion: this.obstaclesVersion,
      result: this.result,
    };
  }

  _bump() {
    this._snapshot = this._buildSnapshot();
    for (const listener of this._listeners) listener();
  }

  _sfx(name) {
    if (this.onSfx) {
      try {
        this.onSfx(name);
      } catch {
        /* som nunca deve quebrar o jogo */
      }
    }
  }

  _emitPulse(action) {
    this.pulse = { id: ++this.pulseId, action };
  }

  // ---------------------------------------------------------------------------
  // Controle de partida
  // ---------------------------------------------------------------------------

  startRun(name) {
    const cleanName =
      String(name ?? '')
        .trim()
        .slice(0, 20) || 'Jogador';
    this._resetAll();
    this.playerName = cleanName;
    this.runId += 1;
    this.status = 'countdown';
    this.countdown = COUNTDOWN_TIME;
    this.phase = 1;
    this.phaseGoal = phaseDistance(1);
    this.speed = phaseSpeed(1);
    this.lives = MAX_LIVES;
    this.spawnTimer = 1.0;
    this._showBanner(`Fase 1`, getPhase(1).name);
    this._bump();
  }

  pause() {
    if (this.status === 'playing' || this.status === 'countdown') {
      this.prevStatus = this.status;
      this.status = 'paused';
      // A postura não deve ficar "congelada" inclinando o personagem na pausa.
      this.bodyTtl = 0;
      this.bodyLean = 0;
      this.bodyOffsetX = 0;
      this._bump();
    }
  }

  resume() {
    if (this.status === 'paused') {
      this.status = this.prevStatus || 'playing';
      this._bump();
    }
  }

  togglePause() {
    if (this.status === 'paused') this.resume();
    else this.pause();
  }

  /** Volta para a tela inicial (trocar jogador / sair). */
  quitToMenu() {
    this._resetAll();
    this.status = 'idle';
    this._bump();
  }

  restart() {
    this.startRun(this.playerName);
  }

  _showBanner(title, subtitle) {
    this.banner = { id: ++this.bannerId, title, subtitle };
  }

  // ---------------------------------------------------------------------------
  // Entrada de ações (pose ou teclado)
  // ---------------------------------------------------------------------------

  input(action) {
    if (this.status !== 'playing') return false;
    let triggered = false;

    switch (action) {
      case 'jump': {
        if (this.grounded) {
          this.grounded = false;
          this.jumpVy = JUMP_VELOCITY;
          this.jumpY = Math.max(this.jumpY, 0.001);
          this.duckTimer = 0;
          this.stats.jumps += 1;
          this._sfx('jump');
          triggered = true;
        }
        break;
      }
      case 'duck': {
        if (!this.grounded) {
          // cancela o pulo e desce rápido
          this.jumpVy = Math.min(this.jumpVy, -14);
        }
        this.duckTimer = DUCK_DURATION;
        this.stats.ducks += 1;
        this._sfx('duck');
        triggered = true;
        break;
      }
      case 'left':
      case 'right': {
        const dir = action === 'left' ? -1 : 1;
        const nextLane = clamp(this.lane + dir, -1, 1);
        if (nextLane !== this.lane) {
          this.lane = nextLane;
          this.stats.laneChanges += 1;
          this._sfx('lane');
          triggered = true;
        }
        break;
      }
      case 'kick': {
        if (this.kickTimer <= 0) {
          this.kickTimer = KICK_DURATION;
          this.stats.kicks += 1;
          this._sfx('kick');
          this._tryDestroy('kick');
          triggered = true;
        }
        break;
      }
      case 'punch': {
        if (this.punchTimer <= 0) {
          this.punchTimer = PUNCH_DURATION;
          this.stats.punches += 1;
          this._sfx('punch');
          this._tryDestroy('punch');
          triggered = true;
        }
        break;
      }
      default:
        return false;
    }

    if (triggered) {
      this._emitPulse(action);
      this._bump();
    }
    return triggered;
  }

  /**
   * Entrada contínua do corpo (pose): o personagem espelha a posição lateral
   * do jogador (faixa -1/0/+1 com histerese) e a inclinação do tronco.
   * Aceita durante a contagem para o jogador já se posicionar antes de correr.
   */
  setBodyInput({ offsetX = 0, lean = 0 } = {}) {
    if (this.status !== 'playing' && this.status !== 'countdown') return false;
    const off = Number.isFinite(offsetX) ? offsetX : 0;
    const ln = Number.isFinite(lean) ? lean : 0;
    this.bodyOffsetX = off;
    this.bodyLean = clamp(ln, -1, 1);
    this.bodyTtl = BODY_INPUT_TIMEOUT;

    // Zona da faixa com histerese:
    // - sair do centro exige |offset| >= BODY_LANE_ENTER
    // - voltar ao centro basta |offset| <= BODY_LANE_EXIT
    // - do lado oposto, um deslocamento grande pode cruzar direto
    let zone = this._gestureZone;
    if (zone === 0) {
      if (off >= BODY_LANE_ENTER) zone = -1;
      else if (off <= -BODY_LANE_ENTER) zone = 1;
    } else if (zone === -1) {
      if (Math.abs(off) <= BODY_LANE_EXIT) zone = 0;
      else if (off <= -BODY_LANE_ENTER) zone = 1;
    } else if (zone === 1) {
      if (Math.abs(off) <= BODY_LANE_EXIT) zone = 0;
      else if (off >= BODY_LANE_ENTER) zone = -1;
    }

    if (zone !== this._gestureZone) {
      this._gestureZone = zone;
      this._applyGestureLane(zone);
    }
    return true;
  }

  _applyGestureLane(zone) {
    const lane = clamp(zone, -1, 1);
    if (lane === this.lane) return;
    this.lane = lane;
    if (this.status === 'playing') {
      this.stats.laneChanges += 1;
      this._sfx('lane');
      this._emitPulse(zone < 0 ? 'left' : zone > 0 ? 'right' : null);
    }
    this._bump();
  }

  _inLaneOf(obstacle, tolerance = 0.5) {
    return Math.abs(this.x - obstacle.lane * LANE_WIDTH) < LANE_WIDTH * tolerance;
  }

  _tryDestroy(type) {
    // Destrói o obstáculo do tipo certo que esteja na mesma faixa e ao alcance.
    for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
      const o = this.obstacles[i];
      if (o.resolved || o.type !== type) continue;
      if (!this._inLaneOf(o)) continue;
      if (o.z < -2.4 || o.z > 1.1) continue;
      this._destroyObstacle(o, i);
      return true;
    }
    return false;
  }

  _destroyObstacle(o, index) {
    o.resolved = true;
    o.destroyed = true;
    this.obstacles.splice(index, 1);
    this.obstaclesVersion += 1;
    this.score += SCORE.destroy;
    this.stats.destroyed += 1;
    this._spawnBurst(
      o.lane * LANE_WIDTH,
      o.type === 'kick' ? 0.9 : 1.3,
      o.z,
      OBSTACLE_TYPES[o.type].color,
      16,
      1.15,
    );
    this._sfx('destroy');
    this._showFloatingScore?.();
  }

  _showFloatingScore() {
    /* reservado para efeitos visuais futuros */
  }

  _spawnBurst(x, y, z, color, count = 12, power = 1) {
    for (let i = 0; i < count; i += 1) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle = this.rng() * Math.PI * 2;
      const up = 2.5 + this.rng() * 5 * power;
      const spread = (1.5 + this.rng() * 3.5) * power;
      this.particles.push({
        id: this.nextParticleId++,
        x,
        y,
        z,
        vx: Math.cos(angle) * spread,
        vy: up,
        vz: Math.sin(angle) * spread * 0.7,
        life: 0.45 + this.rng() * 0.35,
        maxLife: 0.8,
        size: 0.07 + this.rng() * 0.1,
        color,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Loop principal
  // ---------------------------------------------------------------------------

  update(dt) {
    const step = clamp(dt, 0, 0.05);

    if (this.status === 'countdown') {
      this.bodyTtl = Math.max(0, this.bodyTtl - step);
      if (this.bodyTtl <= 0) this.bodyLean = 0;
      this.countdown -= step;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.status = 'playing';
        this.spawnTimer = 0.9;
      }
      this._bump();
      return;
    }

    if (this.status !== 'playing') return;

    // Distância e pontuação
    const ds = this.speed * step;
    this.totalDistance += ds;
    this.phaseDistance += ds;
    this.score += ds * SCORE.meter;

    // Pulo
    if (!this.grounded) {
      this.jumpVy -= GRAVITY * step;
      this.jumpY += this.jumpVy * step;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVy = 0;
        this.grounded = true;
        this._sfx('land');
        this._spawnBurst(this.x, 0.05, 0.1, '#e9e2d0', 5, 0.35);
      }
    }

    // Timers
    this.duckTimer = Math.max(0, this.duckTimer - step);
    this.kickTimer = Math.max(0, this.kickTimer - step);
    this.punchTimer = Math.max(0, this.punchTimer - step);
    this.invincible = Math.max(0, this.invincible - step);
    this.hitTimer = Math.max(0, this.hitTimer - step);
    this.shake = Math.max(0, this.shake - step * 2.4);
    // Se a pose parar de chegar (câmera desligada, jogador sumiu), a
    // inclinação vinda do corpo volta suavemente para zero.
    this.bodyTtl = Math.max(0, this.bodyTtl - step);
    if (this.bodyTtl <= 0) this.bodyLean = 0;

    // Faixa (suavização) + inclinação (inércia da troca de faixa + corpo)
    const targetX = this.lane * LANE_WIDTH;
    const prevX = this.x;
    const k = 1 - Math.exp(-15 * step);
    this.x += (targetX - this.x) * k;
    if (Math.abs(targetX - this.x) < 0.001) this.x = targetX;
    const vx = step > 0 ? (this.x - prevX) / step : 0;
    const targetLean = clamp(-vx * 0.055 + this.bodyLean * BODY_LEAN_GAIN, -0.55, 0.55);
    this.lean += (targetLean - this.lean) * (1 - Math.exp(-12 * step));

    // Obstáculos
    for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
      const o = this.obstacles[i];
      o.z += this.speed * step;
      if (!o.resolved && o.z >= -0.1) {
        this._resolveObstacle(o);
        if (this.status !== 'playing') break; // game over
      }
      if (o.resolved && o.z > DESPAWN_Z) {
        this.obstacles.splice(i, 1);
        this.obstaclesVersion += 1;
      }
    }

    // Partículas
    if (this.particles.length > 0) {
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.life -= step;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy -= 16 * step;
        p.x += p.vx * step;
        p.y = Math.max(0, p.y + p.vy * step);
        p.z += p.vz * step;
      }
    }

    if (this.status !== 'playing') return;

    // Geração de obstáculos
    this.spawnTimer -= step;
    if (this.spawnTimer <= 0) {
      this._spawnRow();
      this.spawnTimer = this._nextGap() / this.speed;
    }

    // Fim de fase
    if (this.phaseDistance >= this.phaseGoal) {
      this._completePhase();
    }

    // HUD (~10 atualizações por segundo)
    this.hudTimer -= step;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.1;
      this._bump();
    }
  }

  // ---------------------------------------------------------------------------
  // Obstáculos
  // ---------------------------------------------------------------------------

  _minGap() {
    return Math.max(11.5, 18 - this.phase * 0.5);
  }

  _nextGap() {
    const min = this._minGap();
    return min + this.rng() * 6.5;
  }

  _pickType() {
    const theme = getPhase(this.phase);
    const types = theme.types;
    return types[Math.floor(this.rng() * types.length)];
  }

  _spawnRow() {
    const theme = getPhase(this.phase);
    const actionTypes = theme.types.filter((t) => t !== 'block');
    const doubleChance = Math.min(0.5, 0.12 + this.phase * 0.035);
    const isDouble = this.rng() < doubleChance;

    if (!isDouble) {
      const lane = LANES[Math.floor(this.rng() * LANES.length)];
      this._addObstacle(this._pickType(), lane);
      return;
    }

    // Linha dupla: a faixa livre fica sempre a até 1 movimento do jogador.
    const freeCandidates = LANES.filter((l) => Math.abs(l - this.lane) <= 1);
    const freeLane = freeCandidates[Math.floor(this.rng() * freeCandidates.length)];
    const blocked = LANES.filter((l) => l !== freeLane);
    let t1 = this._pickType();
    let t2 = this._pickType();
    // Pelo menos um dos obstáculos deve pedir uma ação (pular/agachar/chutar/socar).
    if (t1 === 'block' && t2 === 'block' && actionTypes.length > 0) {
      t1 = actionTypes[Math.floor(this.rng() * actionTypes.length)];
    }
    this._addObstacle(t1, blocked[0]);
    this._addObstacle(t2, blocked[1]);
  }

  _addObstacle(type, lane) {
    this.obstacles.push({
      id: this.nextObstacleId++,
      type,
      lane,
      z: SPAWN_Z,
      resolved: false,
      destroyed: false,
      hit: false,
      variant: Math.floor(this.rng() * 3),
    });
    this.obstaclesVersion += 1;
  }

  _resolveObstacle(o) {
    o.resolved = true;
    const sameLane = this._inLaneOf(o);

    switch (o.type) {
      case 'hurdle': {
        if (this.jumpY >= JUMP_CLEAR_HEIGHT) {
          this._rewardClear(o);
        } else if (sameLane) {
          this._hit(o);
        }
        break;
      }
      case 'beam': {
        if (this.duckTimer > 0) {
          this._rewardClear(o);
        } else if (sameLane) {
          this._hit(o);
        }
        break;
      }
      case 'kick':
      case 'punch': {
        if (!sameLane) {
          // desviou pela troca de faixa
        } else if (o.type === 'kick' && this.kickTimer > 0) {
          this._destroyAtResolve(o);
        } else if (o.type === 'punch' && this.punchTimer > 0) {
          this._destroyAtResolve(o);
        } else {
          this._hit(o);
        }
        break;
      }
      case 'block':
      default: {
        if (!sameLane) {
          this._rewardClear(o, true);
        } else {
          this._hit(o);
        }
        break;
      }
    }
  }

  _rewardClear(o, isDodge = false) {
    this.score += SCORE.clear;
    this.stats.cleared += 1;
    this._sfx(isDodge ? 'dodge' : 'clear');
  }

  _destroyAtResolve(o) {
    const idx = this.obstacles.indexOf(o);
    if (idx >= 0) this._destroyObstacle(o, idx);
  }

  _hit(o) {
    o.hit = true;
    o.resolved = true;
    if (this.invincible > 0) return;
    this.lives -= 1;
    this.invincible = HIT_INVINCIBILITY;
    this.hitTimer = 0.55;
    this.shake = 0.6;
    this.stats.hits += 1;
    this._spawnBurst(this.x, 1.0, 0.2, '#ff4d6d', 10, 0.9);
    this._sfx('hit');
    if (this.lives <= 0) {
      this.lives = 0;
      this._finishRun(false);
    }
  }

  _completePhase() {
    this.score += SCORE.phase;
    if (this.lives < MAX_LIVES) this.lives += 1;

    if (this.phase >= TOTAL_PHASES) {
      this.phaseDistance = this.phaseGoal;
      this._finishRun(true);
      return;
    }

    this.phase += 1;
    this.phaseDistance = Math.max(0, this.phaseDistance - this.phaseGoal);
    this.phaseGoal = phaseDistance(this.phase);
    this.speed = phaseSpeed(this.phase);

    // Limpa a pista para começar o novo cenário com segurança.
    this.obstacles = [];
    this.obstaclesVersion += 1;
    this.spawnTimer = 1.5;
    this.duckTimer = 0;
    this.kickTimer = 0;
    this.punchTimer = 0;
    this.invincible = Math.max(this.invincible, 1.0);
    this._showBanner(`Fase ${this.phase}`, getPhase(this.phase).name);
    this._sfx('phase');
    this._bump();
  }

  _finishRun(victory) {
    const theme = getPhase(this.phase);
    const baseResult = {
      name: this.playerName,
      score: Math.floor(this.score),
      distance: Math.round(this.totalDistance),
      phase: this.phase,
      phaseName: theme.name,
      completedPhases: victory ? TOTAL_PHASES : this.phase - 1,
      victory,
      stats: { ...this.stats },
    };
    let recordInfo = null;
    if (this.onRunEnd) {
      try {
        recordInfo = this.onRunEnd(baseResult);
      } catch {
        recordInfo = null;
      }
    }
    this.result = { ...baseResult, ...(recordInfo || {}) };
    this.status = victory ? 'victory' : 'gameover';
    this.duckTimer = 0;
    this.kickTimer = 0;
    this.punchTimer = 0;
    this.bodyLean = 0;
    this.bodyTtl = 0;
    this.lean = 0;
    this._showBanner(
      victory ? 'Você venceu!' : 'Fim de corrida',
      victory ? 'Todas as 12 fases concluídas' : theme.name,
    );
    this._sfx(victory ? 'victory' : 'gameover');
    this._bump();
  }
}
