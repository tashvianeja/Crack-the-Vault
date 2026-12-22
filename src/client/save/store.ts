/**
 * Saving progress behind one interface (design doc Section 14).
 * Phase 1 is guest play on this device. A signed-in store can implement the
 * same interface later; the rest of the game only ever talks to SaveStore.
 */
import { S } from '@/content/strings';
import { TWIST_IDS, type BadgeId, type SecretId, type TwistId, type WorldId } from '@/lib/shared/types';

const SECRET_IDS = Object.keys(S.secrets.list) as SecretId[];
const BADGE_IDS = Object.keys(S.badges) as BadgeId[];
const WORLDS: WorldId[] = [1, 2, 3, 4, 5];

export interface LevelProgress {
  /** Best star count (0 = never cracked). */
  stars: number;
  bestMessages: number | null;
  wins: number;
  plays: number;
  /** Replay twists cleared on this vault. */
  twists?: TwistId[];
}

export interface SaveData {
  version: 1;
  levels: Record<string, LevelProgress>;
  coins: number;
  /** Badge id -> ISO date it was earned. */
  badges: Partial<Record<BadgeId, string>>;
  seenIntros: WorldId[];
  wins: number;
  /** Sum of messages used across every win, for the average. */
  winMessages: number;
  lastWorld: WorldId;
  /** Practice vaults cracked (1 to 3). */
  trialsDone: number[];
  /** The player closed the "new here?" practice suggestion on the map. */
  trialNudgeDismissed: boolean;
  /** Secret badge id -> ISO date found. */
  secrets: Partial<Record<SecretId, string>>;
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
    seenIntros: [],
    wins: 0,
    winMessages: 0,
    lastWorld: 1,
    trialsDone: [],
    trialNudgeDismissed: false,
    secrets: {},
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
      // Only the five current worlds and the practice vaults count.
      if (!value || typeof value !== 'object' || !/^(w[1-5]-l\d{2}|trial-\d)$/.test(id)) continue;
      const v = value as Partial<LevelProgress>;
      levels[id] = {
        stars: Math.min(3, Math.max(0, Math.floor(Number(v.stars) || 0))),
        bestMessages: typeof v.bestMessages === 'number' ? v.bestMessages : null,
        wins: Math.max(0, Math.floor(Number(v.wins) || 0)),
        plays: Math.max(0, Math.floor(Number(v.plays) || 0)),
        twists: Array.isArray(v.twists) ? [...new Set(v.twists.filter((x): x is TwistId => TWIST_IDS.includes(x as TwistId)))] : [],
      };
    }
  }
  const world = Number(data.lastWorld);
  return {
    ...base,
    levels,
    coins: Math.max(0, Math.floor(Number(data.coins ?? startingCoins) || 0)),
    badges: sanitizeBadges(data.badges),
    seenIntros: Array.isArray(data.seenIntros) ? data.seenIntros.filter((w): w is WorldId => WORLDS.includes(w)) : [],
    wins: Math.max(0, Math.floor(Number(data.wins) || 0)),
    winMessages: Math.max(0, Math.floor(Number(data.winMessages) || 0)),
    lastWorld: (WORLDS.includes(world as WorldId) ? world : 1) as WorldId,
    trialsDone: Array.isArray(data.trialsDone) ? [...new Set(data.trialsDone.filter((n) => n === 1 || n === 2 || n === 3))].sort() : [],
    trialNudgeDismissed: data.trialNudgeDismissed === true,
    secrets: sanitizeSecrets(data.secrets),
  };
}

function sanitizeBadges(raw: unknown): SaveData['badges'] {
  if (!raw || typeof raw !== 'object') return {};
  const out: SaveData['badges'] = {};
  for (const id of BADGE_IDS) {
    const value = (raw as Record<string, unknown>)[id];
    if (typeof value === 'string') out[id] = value.slice(0, 10);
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
