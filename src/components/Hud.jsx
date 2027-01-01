import React from 'react';
import { useEngine, useGame, useSettings } from '../contexts/gameContext.jsx';
import { ACTIONS, ACTION_KEYS, ACTION_LABELS, TOTAL_PHASES, getPhase } from '../game/config.js';
import { Icon } from './Icons.jsx';
import { getPoseStatus } from './poseStatus.js';

function TopBar() {
  const snapshot = useGame();
  const engine = useEngine();
  const { muted, toggleMute } = useSettings();
  const theme = getPhase(snapshot.phase);
  const canPause = snapshot.status === 'playing' || snapshot.status === 'countdown';
  const isPaused = snapshot.status === 'paused';

  const handlePause = () => {
    if (isPaused) engine.resume();
    else if (canPause) engine.pause();
  };

  return (
    <header className="hud__top">
      <div className="hud__phase">
        <span className="hud__phase-chip" style={{ background: theme.accent }}>
          Fase {snapshot.phase}/{TOTAL_PHASES}
        </span>
        <div className="hud__phase-text">
          <strong>{snapshot.phaseName}</strong>
          <span>
            {snapshot.playerName} · {snapshot.totalDistance} m no total
          </span>
        </div>
      </div>

      <div className="hud__progress-wrap">
        <div
          className="hud__progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={snapshot.phaseGoal}
          aria-valuenow={snapshot.phaseDistance}
          aria-label={`Progresso da fase ${snapshot.phase}`}
        >
          <div
            className="hud__progress-fill"
            style={{ width: `${Math.round(snapshot.progress * 100)}%`, background: theme.accent }}
          />
        </div>
        <div className="hud__progress-text">
          <span>
            {snapshot.phaseDistance} / {snapshot.phaseGoal} m
          </span>
          <span>{Math.round(snapshot.progress * 100)}%</span>
        </div>
      </div>

      <div className="hud__right">
        <div className="hud__lives" aria-label={`${snapshot.lives} de ${snapshot.maxLives} vidas`}>
          {Array.from({ length: snapshot.maxLives }, (_, i) => (
            <Icon
              key={i}
              name="heart"
              size={22}
              className={`heart ${i < snapshot.lives ? 'heart--full' : 'heart--empty'}`}
            />
          ))}
        </div>
        <div className="hud__score" aria-label={`Pontuação ${snapshot.score}`}>
          <span>Pontos</span>
          <strong>{snapshot.score.toLocaleString('pt-BR')}</strong>
        </div>
        <div className="hud__buttons">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Ativar som' : 'Desativar som'}
            title={muted ? 'Ativar som' : 'Desativar som'}
          >
            <Icon name={muted ? 'soundOff' : 'soundOn'} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handlePause}
            disabled={!canPause && !isPaused}
            aria-label={isPaused ? 'Continuar' : 'Pausar'}
            title={isPaused ? 'Continuar (P)' : 'Pausar (P)'}
          >
            <Icon name={isPaused ? 'play' : 'pause'} />
          </button>
        </div>
      </div>
    </header>
  );
}

function ActionBar({ pose }) {
  const snapshot = useGame();
  const poseStatus = getPoseStatus(pose);

  return (
    <div className="actionbar">
      <div className="actionbar__status" data-state={poseStatus.state}>
        <span className="actionbar__dot" />
        {poseStatus.text}
      </div>
      <div className="actionbar__chips">
        {ACTIONS.map((action) => {
          const active = snapshot.pulse?.action === action;
          return (
            <div
              key={`${action}-${active ? snapshot.pulse.id : 'idle'}`}
              className={`action-chip action-chip--${action} ${active ? 'is-active' : ''}`}
            >
              <span className="action-chip__label">{ACTION_LABELS[action]}</span>
              <kbd>{ACTION_KEYS[action]}</kbd>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Banner() {
  const { banner } = useGame();
  if (!banner) return null;
  return (
    <div key={banner.id} className="banner" aria-live="polite">
      <div className="banner__title">{banner.title}</div>
      <div className="banner__subtitle">{banner.subtitle}</div>
    </div>
  );
}

export function Countdown() {
  const { status, countdown } = useGame();
  if (status !== 'countdown') return null;
  const label = countdown > 1.8 ? '3' : countdown > 1.1 ? '2' : countdown > 0.4 ? '1' : 'VAI!';
  return (
    <div className="countdown" aria-live="assertive">
      <span className="countdown__hint">Prepare-se!</span>
      <span key={label} className={`countdown__number ${label === 'VAI!' ? 'is-go' : ''}`}>
        {label}
      </span>
    </div>
  );
}

export function Hud({ pose, touch = false }) {
  return (
    <div className="hud">
      <TopBar />
      {!touch && <ActionBar pose={pose} />}
      <Banner />
      <Countdown />
    </div>
  );
}

export default Hud;
