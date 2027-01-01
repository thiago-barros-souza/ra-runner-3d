import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GameEngine } from '../game/engine.js';
import { recordRun, getSettings, saveSettings } from '../game/storage.js';
import {
  playSfx,
  setMuted as applyMuted,
  startMusic,
  stopMusic,
  getAudioDebugInfo,
} from '../game/sfx.js';

const EngineContext = createContext(null);
const SnapshotContext = createContext(null);
const SettingsContext = createContext(null);

export function GameProvider({ children }) {
  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = new GameEngine({
      onRunEnd: (run) => recordRun(run),
      onSfx: (name) => playSfx(name),
    });
  }
  const engine = engineRef.current;

  // Acesso ao motor para depuração/testes automatizados em desenvolvimento
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    window.__RA_ENGINE__ = engine;
    window.__RA_AUDIO_DEBUG__ = getAudioDebugInfo;
  }

  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);

  const initialSettings = useMemo(() => getSettings(), []);
  const [muted, setMutedState] = useState(() => {
    applyMuted(initialSettings.muted);
    return initialSettings.muted;
  });

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      applyMuted(next);
      saveSettings({ muted: next });
      return next;
    });
  }, []);

  // Trilha de fundo suave durante a contagem e a corrida; pausa e fim de
  // corrida interrompem a trilha para dar lugar aos efeitos.
  const status = snapshot.status;
  useEffect(() => {
    if (status === 'playing' || status === 'countdown') startMusic();
    else stopMusic();
  }, [status]);
  useEffect(() => () => stopMusic(), []);

  const settingsValue = useMemo(() => ({ muted, toggleMute }), [muted, toggleMute]);

  return (
    <EngineContext.Provider value={engine}>
      <SettingsContext.Provider value={settingsValue}>
        <SnapshotContext.Provider value={snapshot}>{children}</SnapshotContext.Provider>
      </SettingsContext.Provider>
    </EngineContext.Provider>
  );
}

export function useEngine() {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error('useEngine precisa estar dentro de <GameProvider>');
  return engine;
}

export function useGame() {
  const snapshot = useContext(SnapshotContext);
  if (!snapshot) throw new Error('useGame precisa estar dentro de <GameProvider>');
  return snapshot;
}

export function useSettings() {
  const settings = useContext(SettingsContext);
  if (!settings) throw new Error('useSettings precisa estar dentro de <GameProvider>');
  return settings;
}
