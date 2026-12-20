'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { game } from '@/config/game';
import { TWIST_IDS, type EnergyState, type PublicLevel, type TwistId, type WorldId } from '@/lib/shared/types';
import { api } from './api';
import { audio } from './audio';
import { emptySave, defaultSettings, LocalSaveStore, STORAGE_KEYS, type SaveData, type SaveStore, type Settings } from './save/store';

export type Route =
  | { name: 'title' }
  | { name: 'map'; world?: WorldId }
  | { name: 'play'; levelId: string; twist?: TwistId }
  | { name: 'dossier' }
  | { name: 'about' }
  | { name: 'settings' }
  | { name: 'help' }
  | { name: 'journal' }
  | { name: 'defend' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [head, arg, extra] = parts;
  switch (head) {
    case 'map': {
      const world = Number(arg);
      return [1, 2, 3, 4, 5, 6].includes(world) ? { name: 'map', world: world as WorldId } : { name: 'map' };
    }
    case 'play':
      if (!arg || !/^[a-z0-9-]{1,20}$/.test(arg)) return { name: 'map' };
      return extra && (TWIST_IDS as string[]).includes(extra) ? { name: 'play', levelId: arg, twist: extra as TwistId } : { name: 'play', levelId: arg };
    case 'dossier':
    case 'about':
    case 'settings':
    case 'help':
    case 'journal':
    case 'defend':
      return { name: head };
    default:
      return { name: 'title' };
  }
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'title':
      return '#/';
    case 'map':
      return route.world ? `#/map/${route.world}` : '#/map';
    case 'play':
      return route.twist ? `#/play/${route.levelId}/${route.twist}` : `#/play/${route.levelId}`;
    default:
      return `#/${route.name}`;
  }
}

/** Screen identity for focus handling. Switching clients on the map stays on one screen. */
export function routeKey(route: Route): string {
  return route.name === 'map' ? '#/map' : routeHash(route);
}

interface GameContextValue {
  levels: PublicLevel[];
  /** Practice vaults, playable from Help. */
  trials: PublicLevel[];
  /** The how-to-play panel, which opens over any screen. */
  helpOpen: boolean;
  openHelp: () => void;
  closeHelp: () => void;
  /** Start a practice vault. Started from inside a level, its "done" card offers the way back. */
  startTrial: (n: number) => void;
  /** The level a practice vault was started from, if any. */
  trialReturn: string | null;
  save: SaveData;
  hydrated: boolean;
  updateSave: (fn: (save: SaveData) => SaveData) => void;
  resetProgress: () => void;
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  reducedMotion: boolean;
  energy: EnergyState | null;
  setEnergy: (energy: EnergyState) => void;
  mode: 'mock' | 'live' | null;
  online: boolean;
  route: Route;
  navigate: (route: Route, options?: { replace?: boolean }) => void;
  back: (fallback: Route) => void;
  announce: (text: string, urgent?: boolean) => void;
  /** Set by the shell; records which element to focus when returning to a route. */
  focusMemory: React.MutableRefObject<Map<string, string>>;
  arrivedByBack: React.MutableRefObject<boolean>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error('useGame outside GameProvider');
  return value;
}

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function GameProvider({ levels, trials, children }: { levels: PublicLevel[]; trials: PublicLevel[]; children: ReactNode }) {
  const storeRef = useRef<SaveStore | null>(null);
  const [save, setSave] = useState<SaveData>(() => emptySave(game.coins.starting));
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [energy, setEnergyState] = useState<EnergyState | null>(null);
  const [mode, setMode] = useState<'mock' | 'live' | null>(null);
  const [online, setOnline] = useState(true);
  const [route, setRoute] = useState<Route>({ name: 'title' });
  const [helpOpen, setHelpOpen] = useState(false);
  const [trialReturn, setTrialReturn] = useState<string | null>(null);
  const [politeText, setPolite] = useState('');
  const [urgentText, setUrgent] = useState('');
  const focusMemory = useRef(new Map<string, string>());
  const arrivedByBack = useRef(false);
  const systemReduced = useSystemReducedMotion();
  const reducedMotion = settings.motion === 'reduce' || (settings.motion === 'system' && systemReduced);

  // Load saved progress and settings once, on the client.
  useEffect(() => {
    const store = new LocalSaveStore(game.coins.starting);
    storeRef.current = store;
    const loaded = store.loadProgress();
    setSave(loaded);
    setSettings(store.loadSettings());
    if (loaded.lastEnergy) setEnergyState(loaded.lastEnergy);
    setRoute(parseHash(window.location.hash));
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.progress) setSave(store.loadProgress());
      if (event.key === STORAGE_KEYS.settings) setSettings(store.loadSettings());
    };
    const onPop = () => {
      arrivedByBack.current = true;
      setRoute(parseHash(window.location.hash));
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Energy and AI mode from the server (energy is enforced there, not here).
  useEffect(() => {
    if (!hydrated || !online) return;
    let cancelled = false;
    api
      .session()
      .then((session) => {
        if (cancelled) return;
        setEnergyState(session.energy);
        setMode(session.mode);
      })
      .catch(() => {
        // Offline or server down: keep the last known energy.
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, online]);

  useEffect(() => {
    if (hydrated) storeRef.current?.saveProgress(save);
  }, [save, hydrated]);

  useEffect(() => {
    if (hydrated) storeRef.current?.saveSettings(settings);
    audio.configure(settings);
  }, [settings, hydrated]);

  useEffect(() => {
    document.documentElement.dataset.rm = reducedMotion ? '1' : '0';
  }, [reducedMotion]);

  const updateSave = useCallback((fn: (save: SaveData) => SaveData) => setSave((current) => fn(current)), []);

  const resetProgress = useCallback(() => {
    storeRef.current?.resetProgress();
    setSave(emptySave(game.coins.starting));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch })), []);

  const setEnergy = useCallback((next: EnergyState) => {
    setEnergyState(next);
    setSave((current) => ({ ...current, lastEnergy: next }));
  }, []);

  const navigate = useCallback((next: Route, options: { replace?: boolean } = {}) => {
    const hash = routeHash(next);
    const current = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    arrivedByBack.current = false;
    if (options.replace) window.history.replaceState({ idx: current }, '', hash);
    else if (window.location.hash !== hash) window.history.pushState({ idx: current + 1 }, '', hash);
    setRoute(next);
  }, []);

  const back = useCallback(
    (fallback: Route) => {
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
      if (idx > 0) window.history.back();
      else navigate(fallback, { replace: true });
    },
    [navigate],
  );

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  const startTrial = useCallback(
    (n: number) => {
      const trial = trials[n - 1];
      if (!trial) return;
      setHelpOpen(false);
      // Leaving a real level for practice: remember it, so the practice card can lead back.
      if (route.name === 'play' && !route.levelId.startsWith('trial-')) setTrialReturn(route.levelId);
      else if (route.name !== 'play') setTrialReturn(null);
      navigate({ name: 'play', levelId: trial.id }, { replace: route.name === 'play' && route.levelId.startsWith('trial-') });
    },
    [trials, route, navigate],
  );

  const announce = useCallback((text: string, urgent = false) => {
    const set = urgent ? setUrgent : setPolite;
    set('');
    window.setTimeout(() => set(text), 60);
  }, []);

  const value = useMemo<GameContextValue>(
    () => ({
      levels,
      trials,
      helpOpen,
      openHelp,
      closeHelp,
      startTrial,
      trialReturn,
      save,
      hydrated,
      updateSave,
      resetProgress,
      settings,
      updateSettings,
      reducedMotion,
      energy,
      setEnergy,
      mode,
      online,
      route,
      navigate,
      back,
      announce,
      focusMemory,
      arrivedByBack,
    }),
    [levels, trials, helpOpen, openHelp, closeHelp, startTrial, trialReturn, save, hydrated, updateSave, resetProgress, settings, updateSettings, reducedMotion, energy, setEnergy, mode, online, route, navigate, back, announce],
  );

  return (
    <GameContext.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {politeText}
      </div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {urgentText}
      </div>
    </GameContext.Provider>
  );
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}
