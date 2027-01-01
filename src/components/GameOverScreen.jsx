import React, { useMemo } from 'react';
import { useEngine, useGame } from '../contexts/gameContext.jsx';
import { TOTAL_PHASES } from '../game/config.js';
import { getLocalRanking, getSessionRanking } from '../game/storage.js';
import { Icon } from './Icons.jsx';
import { Ranking } from './Ranking.jsx';

export function GameOverScreen({ touch = false }) {
  const snapshot = useGame();
  const engine = useEngine();
  const { status, result, playerName } = snapshot;
  const active = status === 'gameover' || status === 'victory';
  const resultId = result?.entry?.id;

  const rankings = useMemo(() => {
    if (!active) return { session: [], local: [] };
    return { session: getSessionRanking(), local: getLocalRanking() };
  }, [active, resultId]);

  if (!active || !result) return null;

  const victory = status === 'victory';
  const stats = result.stats || {};

  return (
    <div
      className="overlay overlay--result"
      role="dialog"
      aria-modal="true"
      aria-label={victory ? 'Vitória' : 'Fim de corrida'}
    >
      <div className={`card result-card ${victory ? 'result-card--victory' : ''}`}>
        <div className="result-card__head">
          <span className="result-card__icon">
            <Icon name={victory ? 'trophy' : 'bolt'} size={26} />
          </span>
          <div>
            <span className="card__eyebrow">{victory ? 'Vitória' : 'Fim de corrida'}</span>
            <h2>{victory ? `Parabéns, ${playerName}!` : `Boa corrida, ${playerName}!`}</h2>
            <p>
              {victory
                ? 'Você concluiu as 12 fases e virou uma lenda do RA Runner!'
                : `Você chegou à Fase ${result.phase} — ${result.phaseName}.`}
            </p>
          </div>
        </div>

        {result.isNewBestScore && (
          <div className="record-pill">
            <Icon name="trophy" size={16} /> Novo recorde pessoal de pontuação!
          </div>
        )}

        <div className="result-stats">
          <div className="stat stat--highlight">
            <span>Pontuação</span>
            <strong>{result.score.toLocaleString('pt-BR')}</strong>
            <small>Recorde: {(result.bestScore ?? result.score).toLocaleString('pt-BR')}</small>
          </div>
          <div className="stat">
            <span>Distância</span>
            <strong>{result.distance} m</strong>
            <small>melhor: {result.bestDistance ?? result.distance} m</small>
          </div>
          <div className="stat">
            <span>Fases concluídas</span>
            <strong>
              {result.completedPhases}/{TOTAL_PHASES}
            </strong>
            <small>melhor fase: {result.bestPhase ?? result.phase}</small>
          </div>
          <div className="stat">
            <span>Obstáculos destruídos</span>
            <strong>{stats.destroyed ?? 0}</strong>
            <small>{stats.hits ?? 0} colisões</small>
          </div>
        </div>

        <div className="card__actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={() => engine.restart()}
            autoFocus={!touch}
          >
            <Icon name="play" /> Jogar novamente
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => engine.quitToMenu()}>
            Trocar jogador
          </button>
        </div>

        <section className="result-card__ranking">
          <h3>
            <Icon name="trophy" size={17} /> Ranking
          </h3>
          <Ranking
            session={rankings.session}
            local={rankings.local}
            highlightId={result.entry?.id}
            limit={6}
          />
        </section>

        <p className="result-card__hint">
          {touch
            ? 'Toque em Jogar novamente para recomeçar'
            : 'Pressione Enter para jogar novamente'}
        </p>
      </div>
    </div>
  );
}

export default GameOverScreen;
