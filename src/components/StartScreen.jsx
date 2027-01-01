import React, { useMemo, useRef, useState } from 'react';
import { useEngine } from '../contexts/gameContext.jsx';
import { ACTIONS, ACTION_HINTS, ACTION_KEYS, ACTION_LABELS, ACTION_TOUCH } from '../game/config.js';
import { getLocalRanking, getProfile, getSessionRanking, saveProfile } from '../game/storage.js';
import { playSfx } from '../game/sfx.js';
import { Icon } from './Icons.jsx';
import { Ranking } from './Ranking.jsx';

function Background() {
  return (
    <div className="start__bg" aria-hidden="true">
      <span className="orb orb--1" />
      <span className="orb orb--2" />
      <span className="orb orb--3" />
      <span className="grid-floor" />
    </div>
  );
}

function Guide({ touch = false }) {
  return (
    <ul className="how-grid">
      {ACTIONS.map((action) => (
        <li key={action} className={`how-card how-card--${action}`}>
          <div className="how-card__head">
            <strong>{ACTION_LABELS[action]}</strong>
            {touch ? (
              <span className="how-card__touch">
                <Icon name="touch" size={13} /> {ACTION_TOUCH[action]}
              </span>
            ) : (
              <kbd>{ACTION_KEYS[action]}</kbd>
            )}
          </div>
          <span>{ACTION_HINTS[action]}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Tela inicial: 1) nome do jogador  2) permissão da câmera + guia de gestos.
 * A câmera só é solicitada após um clique explícito ("Ativar câmera").
 */
export function StartScreen({ pose, touch = false }) {
  const engine = useEngine();
  const [profile] = useState(() => getProfile());
  const [name, setName] = useState(profile.name || '');
  // A tela inicial sempre começa confirmando o nome; se a câmera já estiver
  // ativa (ex.: voltou da pausa), o passo seguinte já aparece pronto.
  const [step, setStep] = useState('name');
  const [formError, setFormError] = useState('');
  const inputRef = useRef(null);

  const rankings = useMemo(() => ({ session: getSessionRanking(), local: getLocalRanking() }), []);

  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 20);

  const handleNameSubmit = (event) => {
    event.preventDefault();
    if (cleanName.length < 2) {
      setFormError('Digite um nome com pelo menos 2 letras para começar.');
      inputRef.current?.focus();
      return;
    }
    saveProfile({ name: cleanName });
    setName(cleanName);
    setFormError('');
    playSfx('click');
    // Fecha o teclado virtual do celular antes de ir para o passo da câmera.
    inputRef.current?.blur();
    setStep('camera');
  };

  const startGame = () => {
    const finalName = cleanName.length >= 2 ? cleanName : 'Jogador';
    saveProfile({ name: finalName });
    playSfx('go');
    engine.startRun(finalName);
  };

  // Jogar sem câmera (teclado no desktop / botões na tela no celular):
  // desliga a câmera se estiver ligada, por privacidade e bateria.
  const startWithoutCamera = () => {
    if (pose.status === 'ready') pose.stop();
    startGame();
  };

  const goBack = () => {
    if (pose.status === 'requesting' || pose.status === 'loading') return;
    if (pose.status === 'ready') pose.stop();
    setStep('name');
  };

  if (step === 'camera') {
    return (
      <main className="start">
        <Background />
        <div className="start__panel start__panel--camera">
          <header className="start__hero start__hero--compact">
            <div className="start__badge">Olá, {cleanName || 'corredor'}!</div>
            <h1 className="start__title start__title--sm">
              {pose.status === 'ready' ? (
                <>
                  Câmera pronta para <span>jogar</span>
                </>
              ) : (
                <>
                  Ative a câmera para <span>jogar</span>
                </>
              )}
            </h1>
            <p className="start__subtitle">
              A imagem da webcam é processada apenas no seu navegador — nada é enviado para
              servidores.
              {touch ? ' Você também pode jogar só com os botões na tela.' : ''}
            </p>
          </header>

          <section className="camera-card" data-status={pose.status} aria-live="polite">
            <div className="camera-card__icon">
              <Icon name="camera" size={28} />
            </div>

            {pose.status === 'idle' && (
              <>
                <h2>Permissão de câmera</h2>
                <p>
                  O jogo usa a sua webcam para reconhecer seus movimentos. O navegador vai pedir sua
                  permissão ao clicar no botão abaixo.
                  {touch ? ' Sem câmera? Use os botões na tela.' : ''}
                </p>
                <button type="button" className="btn btn--primary btn--lg" onClick={pose.start}>
                  <Icon name="camera" /> Ativar câmera
                </button>
              </>
            )}

            {pose.status === 'requesting' && (
              <>
                <h2>Aguardando permissão…</h2>
                <p>Confirme o acesso à câmera na janela que o navegador abriu.</p>
                <span className="spinner" aria-hidden="true" />
              </>
            )}

            {pose.status === 'loading' && (
              <>
                <h2>Carregando o detector de pose…</h2>
                <p>Estamos preparando o reconhecimento de movimentos no seu navegador.</p>
                <span className="spinner" aria-hidden="true" />
              </>
            )}

            {pose.status === 'ready' && (
              <>
                <h2>Câmera pronta!</h2>
                <p className={`detect-pill ${pose.detected ? 'is-ok' : ''}`}>
                  <span className="detect-pill__dot" />
                  {pose.detected
                    ? pose.calibrated
                      ? touch
                        ? 'Tudo pronto — use o corpo ou os botões na tela'
                        : 'Tudo pronto — use o corpo para jogar na pista'
                      : 'Jogador detectado — fique no centro para calibrar…'
                    : 'Posicione-se de frente para a câmera, com o corpo visível'}
                </p>
                <button type="button" className="btn btn--primary btn--lg" onClick={startGame}>
                  <Icon name="play" /> Começar corrida
                </button>
              </>
            )}

            {pose.status === 'error' && (
              <>
                <h2>Não foi possível usar a câmera</h2>
                <p className="camera-card__error" role="alert">
                  {pose.error}
                </p>
                <button type="button" className="btn btn--secondary" onClick={pose.start}>
                  Tentar novamente
                </button>
              </>
            )}
          </section>

          <div className="start__actions">
            {pose.status !== 'ready' &&
              pose.status !== 'requesting' &&
              pose.status !== 'loading' && (
                <button type="button" className="btn btn--secondary btn--lg" onClick={startGame}>
                  <Icon name={touch ? 'touch' : 'keyboard'} />{' '}
                  {touch ? 'Jogar com os botões na tela' : 'Jogar com teclado'}
                </button>
              )}
            {pose.status === 'ready' && (
              <button type="button" className="btn btn--ghost" onClick={startWithoutCamera}>
                <Icon name={touch ? 'touch' : 'keyboard'} />{' '}
                {touch ? 'Jogar só com os botões (sem câmera)' : 'Jogar sem câmera (teclado)'}
              </button>
            )}
            {pose.status !== 'requesting' && pose.status !== 'loading' && (
              <button type="button" className="btn btn--ghost" onClick={goBack}>
                <Icon name="arrowLeft" size={16} /> Voltar
              </button>
            )}
          </div>

          <section className="start__how">
            <h2>{touch ? 'Gestos e botões na tela' : 'Gestos e teclas'}</h2>
            <Guide touch={touch} />
            <p className="start__tip">
              Dica: para os gestos, fique a 2–3 passos da câmera, com o corpo inteiro visível e em
              local bem iluminado.
              {touch
                ? ' No celular ou tablet, use os botões na tela (segure Agachar para continuar agachado) — funcionam até sem câmera.'
                : ' Você também pode usar o teclado a qualquer momento.'}
            </p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="start">
      <Background />
      <div className="start__panel">
        <header className="start__hero">
          <div className="start__badge">
            <Icon name="bolt" size={15} /> Realidade Aumentada
          </div>
          <h1 className="start__title">
            RA Runner <span>3D</span>
          </h1>
          <p className="start__subtitle">
            {touch
              ? 'Corra com o corpo ou pelos botões na tela! A webcam detecta seus movimentos e comanda o personagem por 12 fases com cenários diferentes.'
              : 'Corra com o corpo! A webcam detecta seus movimentos e comanda o personagem por 12 fases com cenários diferentes.'}
          </p>
        </header>

        <form className="start__form" onSubmit={handleNameSubmit} noValidate>
          <label htmlFor="player-name">Qual é o seu nome, corredor?</label>
          <div className="start__input-row">
            <input
              id="player-name"
              ref={inputRef}
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (formError) setFormError('');
              }}
              maxLength={20}
              placeholder="Digite seu nome"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="go"
              autoFocus={!touch}
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'name-error' : undefined}
            />
            <button type="submit" className="btn btn--primary btn--lg">
              Continuar
            </button>
          </div>
          {formError && (
            <p id="name-error" className="form-error" role="alert">
              {formError}
            </p>
          )}
          <p className="start__hint">
            Seu nome e seus recordes ficam salvos apenas neste navegador.
          </p>
        </form>

        <section className="start__how">
          <h2>Como jogar</h2>
          <Guide touch={touch} />
        </section>

        <section className="start__ranking">
          <h2>
            <Icon name="trophy" size={18} /> Ranking
          </h2>
          <Ranking session={rankings.session} local={rankings.local} />
        </section>
      </div>
    </main>
  );
}

export default StartScreen;
