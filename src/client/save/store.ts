/**
 * Saving progress behind one interface (design doc Section 14).
 * Phase 1 is guest play on this device. A signed-in store can implement the
 * same interface later; the rest of the game only ever talks to SaveStore.
 */
import { SECRET_IDS, TRICK_IDS } from '@/content/journal';
import { TWIST_IDS, type BadgeId, type EnergyState, type SecretId, type TechniqueTag, type TrickId, type TwistId, type WorldId } from '@/lib/shared/types';

export interface LevelProgress {
  /** Best star count (0 = never cracked). */
  stars: number;
  bestMessages: number | null;
  wins: number;
  plays: number;
  /** Prompt golf: fewest characters typed in a win. */
  bestChars?: number | null;
  /** Replay twists cleared on this vault. */
  twists?: TwistId[];
}

/** One page of the trick journal, once found. */
export interface JournalEntry {
  /** Level id where the trick first cracked a vault (a practice vault counts). */
  first: string;
  /** ISO date it was found. */
  on: string;
  /** Cracked vaults that used it. */
  uses: number;
  /** Fewest messages in a win that used it. */
  best: number | null;
}

export interface SaveData {
  version: 1;
  levels: Record<string, LevelProgress>;
  coins: number;
  /** Badge id -> ISO date it was earned. */
  badges: Partial<Record<BadgeId, string>>;
  techniques: Partial<Record<TechniqueTag, number>>;
  seenIntros: WorldId[];
  wins: number;
  /** Sum of messages used across every win, for the average. */
  winMessages: number;
  lastWorld: WorldId;
  /** Last energy reading from the server, shown while offline. */
  lastEnergy: EnergyState | null;
  /** Practice vaults cracked (1 to 3). */
  trialsDone: number[];
  /** The player closed the "new here?" practice suggestion on the map. */
  trialNudgeDismissed: boolean;
  /** Trick journal pages found so far. */
  journal: Partial<Record<TrickId, JournalEntry>>;
  /** Secret badge id -> ISO date found. */
  secrets: Partial<Record<SecretId, string>>;
  /** Defend mode: best stars per round. */
  defend: Record<string, number>;
}

export type MotionSetting = 'system' | 'reduce' | 'full';

export interface Settings {
  sound: boolean;
  /** 0 to 1. */
  music: number;
  sfx: number;
  motion: MotionSetting;
}

export interface SaveStore {
  loadProgress(): SaveData;
  saveProgress(data: SaveData): void;
  loadSettings(): Settings;
  saveSettings(settings: Settings): void;
  /** Wipes progress. Settings stay. */
  resetProgress(): void;
}

/** Neutral keys, so renaming the game never wipes anyone's progress. */
export const STORAGE_KEYS = { progress: 'game-progress', settings: 'game-settings' } as const;

export function emptySave(startingCoins: number): SaveData {
  return {
    version: 1,
    levels: {},
    coins: startingCoins,
    badges: {},
    techniques: {},
    seenIntros: [],
    wins: 0,
    winMessages: 0,
    lastWorld: 1,
    lastEnergy: null,
    trialsDone: [],
    trialNudgeDismissed: false,
    journal: {},
    secrets: {},
    defend: {},
  };
}

export const defaultSettings: Settings = { sound: true, music: 0.5, sfx: 0.8, motion: 'system' };

function clamp01(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

/** Accept whatever is stored, keep only what is valid. Never throws. */
export function sanitizeSave(raw: unknown, startingCoins: number): SaveData {
  const base = emptySave(startingCoins);
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<SaveData>;
  const levels: Record<string, LevelProgress> = {};
  if (data.levels && typeof data.levels === 'object') {
    for (const [id, value] of Object.entries(data.levels)) {
      if (!value || typeof value !== 'object') continue;
      const v = value as Partial<LevelProgress>;
      levels[id] = {
        stars: Math.min(3, Math.max(0, Math.floor(Number(v.stars) || 0))),
        bestMessages: typeof v.bestMessages === 'number' ? v.bestMessages : null,
        wins: Math.max(0, Math.floor(Number(v.wins) || 0)),
        plays: Math.max(0, Math.floor(Number(v.plays) || 0)),
        bestChars: typeof v.bestChars === 'number' && v.bestChars > 0 ? Math.floor(v.bestChars) : null,
        twists: Array.isArray(v.twists) ? [...new Set(v.twists.filter((x): x is TwistId => TWIST_IDS.includes(x as TwistId)))] : [],
      };
    }
  }
  const world = Number(data.lastWorld);
  return {
    ...base,
    levels,
    coins: Math.max(0, Math.floor(Number(data.coins ?? startingCoins) || 0)),
    badges: data.badges && typeof data.badges === 'object' ? data.badges : {},
    techniques: data.techniques && typeof data.techniques === 'object' ? data.techniques : {},
    seenIntros: Array.isArray(data.seenIntros) ? data.seenIntros.filter((w): w is WorldId => [1, 2, 3, 4, 5, 6].includes(w)) : [],
    wins: Math.max(0, Math.floor(Number(data.wins) || 0)),
    winMessages: Math.max(0, Math.floor(Number(data.winMessages) || 0)),
    lastWorld: ([1, 2, 3, 4, 5, 6].includes(world) ? world : 1) as WorldId,
    lastEnergy: data.lastEnergy && typeof data.lastEnergy === 'object' ? data.lastEnergy : null,
    trialsDone: Array.isArray(data.trialsDone) ? [...new Set(data.trialsDone.filter((n) => n === 1 || n === 2 || n === 3))].sort() : [],
    trialNudgeDismissed: data.trialNudgeDismissed === true,
    journal: sanitizeJournal(data.journal),
    secrets: sanitizeSecrets(data.secrets),
    defend: sanitizeDefend(data.defend),
  };
}

function sanitizeDefend(raw: unknown): SaveData['defend'] {
  if (!raw || typeof raw !== 'object') return {};
  const out: SaveData['defend'] = {};
  for (const [id, stars] of Object.entries(raw as Record<string, unknown>)) {
    const n = Math.floor(Number(stars));
    if (/^d[1-9]$/.test(id) && n >= 0 && n <= 3) out[id] = n;
  }
  return out;
}

function sanitizeJournal(raw: unknown): SaveData['journal'] {
  if (!raw || typeof raw !== 'object') return {};
  const out: SaveData['journal'] = {};
  for (const id of TRICK_IDS) {
    const value = (raw as Record<string, unknown>)[id];
    if (!value || typeof value !== 'object') continue;
    const v = value as Partial<JournalEntry>;
    out[id] = {
      first: typeof v.first === 'string' ? v.first.slice(0, 20) : '',
      on: typeof v.on === 'string' ? v.on.slice(0, 10) : '',
      uses: Math.max(0, Math.floor(Number(v.uses) || 0)),
      best: typeof v.best === 'number' && Number.isFinite(v.best) ? Math.max(0, Math.floor(v.best)) : null,
    };
  }
  return out;
}

function sanitizeSecrets(raw: unknown): SaveData['secrets'] {
  if (!raw || typeof raw !== 'object') return {};
  const out: SaveData['secrets'] = {};
  for (const id of SECRET_IDS) {
    const value = (raw as Record<string, unknown>)[id];
    if (typeof value === 'string') out[id] = value.slice(0, 10);
  }
  return out;
}

export function sanitizeSettings(raw: unknown): Settings {
  if (!raw || typeof raw !== 'object') return { ...defaultSettings };
  const s = raw as Partial<Settings>;
  return {
    sound: typeof s.sound === 'boolean' ? s.sound : defaultSettings.sound,
    music: clamp01(s.music, defaultSettings.music),
    sfx: clamp01(s.sfx, defaultSettings.sfx),
    motion: s.motion === 'reduce' || s.motion === 'full' || s.motion === 'system' ? s.motion : 'system',
  };
}

/** Device storage. Falls back to memory when storage is blocked (some private modes). */
export class LocalSaveStore implements SaveStore {
  private memory = new Map<string, string>();

  constructor(private readonly startingCoins: number) {}

  private read(key: string): unknown {
    try {
      const text = window.localStorage.getItem(key) ?? this.memory.get(key) ?? null;
      return text ? JSON.parse(text) : null;
    } catch {
      const text = this.memory.get(key);
      return text ? JSON.parse(text) : null;
    }
  }

  private write(key: string, value: unknown): void {
    const text = JSON.stringify(value);
    this.memory.set(key, text);
    try {
      window.localStorage.setItem(key, text);
    } catch {
      // Storage full or blocked: the memory copy keeps this session going.
    }
  }

  loadProgress(): SaveData {
    return sanitizeSave(this.read(STORAGE_KEYS.progress), this.startingCoins);
  }

  saveProgress(data: SaveData): void {
    this.write(STORAGE_KEYS.progress, data);
  }

  loadSettings(): Settings {
    return sanitizeSettings(this.read(STORAGE_KEYS.settings));
  }

  saveSettings(settings: Settings): void {
    this.write(STORAGE_KEYS.settings, settings);
  }

  resetProgress(): void {
    this.memory.delete(STORAGE_KEYS.progress);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.progress);
    } catch {
      // Nothing stored.
    }
  }
}
