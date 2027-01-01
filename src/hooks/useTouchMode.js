import { useEffect, useState } from 'react';

/**
 * Detecta dispositivos de toque (celular/tablet) para mostrar os controles na
 * tela e adaptar os textos dos menus (sem depender de teclado).
 * Também ativa o modo toque no primeiro `touchstart`, cobrindo notebooks com
 * tela sensível ao toque e emuladores que não expõem `pointer: coarse`.
 */
export function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  const mq = (query) => {
    try {
      return window.matchMedia?.(query).matches ?? false;
    } catch {
      return false;
    }
  };
  const coarse = mq('(pointer: coarse)');
  const noHover = mq('(hover: none)');
  const anyFine = mq('(any-pointer: fine)');
  const touchPoints = (navigator.maxTouchPoints || 0) > 0;
  if (coarse && noHover) return true;
  if (touchPoints && !anyFine) return true;
  return false;
}

export function useTouchMode() {
  const [touch, setTouch] = useState(detectTouchDevice);

  useEffect(() => {
    if (touch) return undefined;
    const onFirstTouch = () => setTouch(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, [touch]);

  return touch;
}

export default useTouchMode;
