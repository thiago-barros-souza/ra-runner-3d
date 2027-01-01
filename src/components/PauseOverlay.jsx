import React from 'react';
import { useEngine, useGame } from '../contexts/gameContext.jsx';
import { ACTIONS, ACTION_KEYS, ACTION_LABELS, ACTION_TOUCH_HINTS } from '../game/config.js';
import { Icon } from './Icons.jsx';

export function PauseOverlay({ touch = false }) {
  const { status } = useGame();
  const engine = useEngine();

  if (status !== 'paused') return null;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Jogo pausado">
      <div className="card card--pause">
        <span className="card__eyebrow">Pausa</span>
        <h2>Jogo pausado</h2>
        <p>
          Respire fundo e continue quando quiser.{' '}
          {touch ? 'Toque em Continuar para voltar.' : 'Pressione P ou Esc para voltar.'}
        </p>

        <div className="card__actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={() => engine.resume()}
          >
            <Icon name="play" /> Continuar
          </button>
          <div className="card__actions-row">
            <button type="button" className="btn btn--secondary" onClick={() => engine.restart()}>
              Reiniciar corrida
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => engine.quitToMenu()}>
              Sair para o início
            </button>
          </div>
        </div>

        <ul className={`card__keys ${touch ? 'card__keys--touch' : ''}`}>
          {ACTIONS.map((action) => (
            <li key={action}>
              <span className="card__key-label">{ACTION_LABELS[action]}</span>
              {touch ? (
                <span className="card__touch">{ACTION_TOUCH_HINTS[action]}</span>
              ) : (
                <kbd>{ACTION_KEYS[action]}</kbd>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default PauseOverlay;
