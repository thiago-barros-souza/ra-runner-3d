import React, { useMemo, useState } from 'react';

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/**
 * Ranking com abas: "Sessão" (sessionStorage) e "Recordes" (localStorage).
 */
export function Ranking({
  session = [],
  local = [],
  highlightId = null,
  limit = 8,
  defaultTab = 'session',
}) {
  const [tab, setTab] = useState(defaultTab);
  const list = tab === 'session' ? session : local;
  const visible = useMemo(() => list.slice(0, limit), [list, limit]);

  return (
    <div className="ranking">
      <div className="ranking__tabs" role="tablist" aria-label="Ranking">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'session'}
          className={`ranking__tab ${tab === 'session' ? 'is-active' : ''}`}
          onClick={() => setTab('session')}
        >
          Sessão <span className="ranking__count">{session.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'local'}
          className={`ranking__tab ${tab === 'local' ? 'is-active' : ''}`}
          onClick={() => setTab('local')}
        >
          Recordes locais <span className="ranking__count">{local.length}</span>
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="ranking__empty">
          {tab === 'session'
            ? 'Nenhuma corrida nesta sessão ainda. O ranking aparece aqui depois da primeira corrida!'
            : 'Nenhum recorde salvo neste navegador ainda.'}
        </p>
      ) : (
        <ol className="ranking__list">
          {visible.map((entry, index) => {
            const isCurrent = highlightId && entry.id === highlightId;
            return (
              <li
                key={entry.id ?? `${entry.name}-${index}`}
                className={`ranking__item ${isCurrent ? 'is-current' : ''}`}
              >
                <span className={`ranking__pos ranking__pos--${index + 1}`}>{index + 1}</span>
                <span className="ranking__name">
                  {entry.name}
                  {isCurrent && <span className="ranking__you">você</span>}
                </span>
                <span className="ranking__meta">
                  {entry.victory ? '🏆 12/12' : `Fase ${entry.phase}`}
                </span>
                <span className="ranking__score">{entry.score.toLocaleString('pt-BR')}</span>
                <span className="ranking__time">{formatDate(entry.finishedAt)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default Ranking;
