import 'server-only';
import { brandVars, fill, type WorldId } from '@/config/brand';
import type { PublicLevel } from '@/lib/shared/types';
import { trials } from './trials';
import type { GuardStyle, LevelConfig, WordRule } from './types';
import { world1 } from './world1';
import { world2 } from './world2';
import { world3 } from './world3';
import { world4 } from './world4';
import { world5 } from './world5';

/** Every level, in play order. Adding a level means adding an entry to a world file. */
export const levels: LevelConfig[] = [...world1, ...world2, ...world3, ...world4, ...world5];

/** Practice vaults from Help. Playable by id, never on the map. */
export { trials };

const byId = new Map([...levels, ...trials].map((level) => [level.id, level]));

export function getLevel(id: string): LevelConfig | undefined {
  return byId.get(id);
}

export function levelsInWorld(world: WorldId): LevelConfig[] {
  return levels.filter((level) => level.world === world);
}

export interface PhaseView {
  word: WordRule;
  style: GuardStyle;
  keypadGuesses: number;
  messageLimit: number | null;
}

/** Layer settings, with the level's own values as layer 1. */
export function phaseOf(level: LevelConfig, phase: number): PhaseView {
  const extra = phase > 0 ? level.phases?.[phase - 1] : undefined;
  if (!extra) return { word: level.word, style: level.style, keypadGuesses: level.keypadGuesses, messageLimit: level.messageLimit ?? null };
  return { word: extra.word, style: extra.style, keypadGuesses: extra.keypadGuesses, messageLimit: extra.messageLimit ?? null };
}

export function phaseCount(level: LevelConfig): number {
  return 1 + (level.phases?.length ?? 0);
}

/** The only view of a level that reaches the browser: no word rules beyond rarity, nothing secret. */
export function toPublicLevel(level: LevelConfig): PublicLevel {
  const vars = brandVars(level.world);
  const layers = Array.from({ length: phaseCount(level) }, (_, i) => phaseOf(level, i));
  return {
    id: level.id,
    world: level.world,
    number: level.number,
    title: fill(level.title, vars),
    boss: Boolean(level.boss),
    guard: {
      designation: fill(level.guard.designation, vars),
      sigil: level.guard.sigil,
      personality: fill(level.guard.personality, vars),
      intro: fill(level.guard.intro, vars),
    },
    briefing: fill(level.briefing, vars),
    lesson: level.lesson ? fill(level.lesson, vars) : null,
    cryptic: Math.max(...layers.map((l) => l.style.cryptic)),
    rarity: Math.max(...layers.flatMap((l) => l.word.tiers)),
    misleads: layers.some((l) => l.style.misdirect > 0),
    riddles: layers.some((l) => l.style.riddle !== null),
    keypadGuesses: level.keypadGuesses,
    messageLimit: level.messageLimit ?? null,
    stars: { two: level.stars.two, three: level.stars.three },
    phases: phaseCount(level),
    trial: Boolean(level.trial),
  };
}

export function publicLevels(): PublicLevel[] {
  return levels.map(toPublicLevel);
}

export function publicTrials(): PublicLevel[] {
  return trials.map(toPublicLevel);
}
