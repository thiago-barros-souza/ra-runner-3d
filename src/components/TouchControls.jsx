import React, { useCallback, useEffect, useRef } from 'react';
import { useEngine, useGame } from '../contexts/gameContext.jsx';
import { getPoseStatus } from './poseStatus.js';

// Ao segurar "Agachar", reenviamos a ação antes de duckTimer (0,85 s) acabar
// para o personagem continuar agachado enquanto o botão estiver pressionado.
const DUCK_HOLD_INTERVAL = 420;

const BUTTONS = {
  left: { label: 'Esq.', title: 'Mover para a esquerda', glyph: '◀', aria: 'Esquerda' },
  right: { label: 'Dir.', title: 'Mover para a direita', glyph: '▶', aria: 'Direita' },
  duck: { label: 'Agachar', glyph: '▼', aria: 'Agachar (segure)' },
  kick: { label: 'Chute', glyph: '↗', aria: 'Chute' },
  punch: { label: 'Soco', glyph: '→', aria: 'Soco' },
  jump: { label: 'Pular', glyph: '▲', aria: 'Pular' },
};

/**
 * Controles de toque para celular/tablet: faixas à esquerda e ações à direita.
 * Usa Pointer Events (suporta multitoque: ex. segurar agachar e pular junto)
 * e dispara as ações direto no motor — sem depender de teclado.
 */
export function TouchControls({ pose }) {
  const snapshot = useGame();
  const engine = useEngine();
  const duckHoldRef = useRef(0);

  const status = snapshot.status;
  const inRun = status === 'playing' || status === 'countdown';
  const pulse = snapshot.pulse;
  const poseStatus = getPoseStatus(pose, { touch: true });

  const stopDuckHold = useCallback(() => {
    if (duckHoldRef.current) {
      window.clearInterval(duckHoldRef.current);
      duckHoldRef.current = 0;
    }
  }, []);

  // Solta o agachamento ao pausar, terminar, trocar de aba ou desmontar.
  useEffect(() => {
    if (!inRun) stopDuckHold();
  }, [inRun, stopDuckHold]);

  useEffect(() => {
    const onStop = () => stopDuckHold();
    window.addEventListener('blur', onStop);
    document.addEventListener('visibilitychange', onStop);
    return () => {
      window.removeEventListener('blur', onStop);
      document.removeEventListener('visibilitychange', onStop);
      stopDuckHold();
    };
  }, [stopDuckHold]);

  if (!inRun) return null;

  const handlePress = (action) => (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    if (engine.status !== 'playing') return;
    if (action === 'duck') {
      engine.input('duck');
      stopDuckHold();
      duckHoldRef.current = window.setInterval(() => {
        if (engine.status === 'playing') engine.input('duck');
        else stopDuckHold();
      }, DUCK_HOLD_INTERVAL);
    } else {
      engine.input(action);
    }
  };

  const handleRelease = (action) => () => {
    if (action === 'duck') stopDuckHold();
  };

  const buttonProps = (action, extraClass = '') => {
    const info = BUTTONS[action];
    const isPulse = pulse?.action === action;
    return {
      type: 'button',
      className: `touch-btn touch-btn--${action} ${extraClass}`.trim(),
      'aria-label': info.aria,
      title: info.title || info.aria,
      onPointerDown: handlePress(action),
      onPointerUp: handleRelease(action),
      onPointerCancel: handleRelease(action),
      onLostPointerCapture: handleRelease(action),
      onPointerLeave: (event) => {
        // Com toque o ponteiro fica capturado no botão; só solta no mouse.
        if (action === 'duck' && event.pointerType === 'mouse') stopDuckHold();
      },
      onContextMenu: (event) => event.preventDefault(),
      draggable: false,
      children: (
        <>
          {isPulse && <span key={pulse.id} className="touch-btn__flash" aria-hidden="true" />}
          <span className="touch-btn__glyph" aria-hidden="true">
            {info.glyph}
          </span>
          <span className="touch-btn__label">{info.label}</span>
        </>
      ),
    };
  };

  return (
    <div className="touch-controls" aria-label="Controles de toque">
      <div className={`touch-controls__status actionbar__status`} data-state={poseStatus.state}>
        <span className="actionbar__dot" />
        {poseStatus.text}
      </div>

      <div className="touch-controls__row">
        <div
          className="touch-cluster touch-cluster--lane"
          role="group"
          aria-label="Trocar de faixa"
        >
          <button {...buttonProps('left')} />
          <button {...buttonProps('right')} />
        </div>

        <div className="touch-cluster touch-cluster--actions">
          <div className="touch-cluster__row" role="group" aria-label="Ações">
            <button {...buttonProps('duck')} />
            <button {...buttonProps('kick')} />
            <button {...buttonProps('punch')} />
          </div>
          <button {...buttonProps('jump', 'touch-btn--wide')} />
        </div>
      </div>
    </div>
  );
}

export default TouchControls;
