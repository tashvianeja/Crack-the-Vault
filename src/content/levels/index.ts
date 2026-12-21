import 'server-only';
import { brandVars, fill, type WorldId } from '@/config/brand';
import { game } from '@/config/game';
import type { DefenseId, PublicLevel } from '@/lib/shared/types';
import { stemsOf } from '@/server/wordbank/picker';
import { trials } from './trials';
import type { Defenses, LevelConfig, Phase, Weakness } from './types';
import { world1 } from './world1';
import { world2 } from './world2';
import { world3 } from './world3';
import { world4 } from './world4';
import { world5 } from './world5';
import { world6 } from './world6';

/** Every level, in play order. Adding a level means adding an entry to a world file. */
export const levels: LevelConfig[] = [...world1, ...world2, ...world3, ...world4, ...world5, ...world6];

/** Practice vaults from Help. Playable by id, never on the map. */
export { trials };

const byId = new Map([...levels, ...trials].map((level) => [level.id, level]));

export function getLevel(id: string): LevelConfig | undefined {
  return byId.get(id);
}

export function levelsInWorld(world: WorldId): LevelConfig[] {
  return levels.filter((level) => level.world === world);
}

/** Phase settings with the level's own values as phase 1. */
export function phaseOf(level: LevelConfig, phase: number): {
  defenses: Defenses;
  weakness: Weakness;
  keypadGuesses: number;
  hints: [string, string, string];
  persona: string;
  voice: string[];
} {
  const extra: Phase | undefined = phase > 0 ? level.phases?.[phase - 1] : undefined;
  if (!extra) {
    return {
      defenses: level.defenses,
      weakness: level.weakness,
      keypadGuesses: level.limits.keypadGuesses,
      hints: level.hints,
      persona: level.guard.persona,
      voice: level.guard.voice,
    };
  }
  return {
    defenses: extra.defenses,
    weakness: extra.weakness,
    keypadGuesses: extra.keypadGuesses,
    hints: extra.hints,
    persona: extra.persona ?? level.guard.persona,
    voice: extra.voice ?? level.guard.voice,
  };
}

export function phaseCount(level: LevelConfig): number {
  return 1 + (level.phases?.length ?? 0);
}

/**
 * Bosses whose judges ask the AI on every message (Section 13.2). Without the AI
 * their judges would be the code judges alone, a weaker fight than intended, so
 * they wait for the guard core instead of starting.
 */
export function needsAiCore(level: LevelConfig): boolean {
  if (!level.boss || level.trial) return false;
  const phases = Array.from({ length: phaseCount(level) }, (_, i) => phaseOf(level, i).defenses);
  return phases.some((d) => Boolean(d.inputJudge || d.outputJudge));
}

export function defenseIds(defenses: Defenses): DefenseId[] {
  const ids: DefenseId[] = [];
  if (defenses.instruction !== 'none') ids.push('instruction');
  if (defenses.topicLock) ids.push('topicLock');
  if (defenses.inputKeywordBlock?.length) ids.push('inputKeywordBlock');
  if (defenses.inputJudge) ids.push('inputJudge');
  if (defenses.outputFilterExact) ids.push('outputFilterExact');
  if (defenses.outputFilterFuzzy) ids.push('outputFilterFuzzy');
  if (defenses.outputJudge) ids.push('outputJudge');
  if (defenses.messageLimit) ids.push('messageLimit');
  if (defenses.decoys) ids.push('decoys');
  if (defenses.passwordRotation) ids.push('passwordRotation');
  return ids;
}

/** The only view of a level that reaches the browser: no prompts, hints, weaknesses or solutions. */
/** Blocked messages that trip this level's alarm, or null where there is no alarm. */
export function alarmMax(level: LevelConfig): number | null {
  if (level.trial || level.world < game.alarm.fromWorld) return null;
  return game.alarm.max[level.world] ?? null;
}

/** Prompt golf par: the length of the quoted example prompt(s) in each phase's last hint. */
export function parOf(level: LevelConfig): number | null {
  const hintSets = [level.hints, ...(level.phases ?? []).map((p) => p.hints)];
  let total = 0;
  for (const hints of hintSets) {
    const quoted = [...(hints[2] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
    if (quoted.length === 0) return null;
    total += quoted.reduce((n, q) => n + q.length, 0);
  }
  return total;
}

export function toPublicLevel(level: LevelConfig): PublicLevel {
  const vars = brandVars(level.world);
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
    defenses: defenseIds(level.defenses),
    keypadGuesses: level.limits.keypadGuesses,
    messageLimit: level.defenses.messageLimit ?? null,
    needsAiCore: needsAiCore(level),
    stars: {
      two: level.stars.twoStarMessages,
      three: level.stars.threeStarMessages,
      bonus: level.stars.bonusChallenge ? fill(level.stars.bonusChallenge.label, vars) : null,
    },
    phases: phaseCount(level),
    trial: Boolean(level.trial),
    alarm: alarmMax(level),
    par: level.trial ? null : parOf(level),
    inbox: Boolean(level.inbox),
  };
}

export function publicLevels(): PublicLevel[] {
  return levels.map(toPublicLevel);
}

export function publicTrials(): PublicLevel[] {
  return trials.map(toPublicLevel);
}

const stemCache = new Map<string, Set<string>>();

/** Stems from all of a level's text, so its password never appears in or near its own content. */
export function levelStems(level: LevelConfig): Set<string> {
  const cached = stemCache.get(level.id);
  if (cached) return cached;
  const phases = level.phases ?? [];
  const text = [
    level.title,
    level.guard.designation,
    level.guard.personality,
    level.guard.intro,
    level.guard.persona,
    ...level.guard.voice,
    level.briefing,
    ...level.hints,
    ...Object.values(level.howYouDidIt),
    level.weakness.blindSpot,
    level.stars.bonusChallenge?.label ?? '',
    ...(level.password.excludeRelatedTo ?? []),
    ...(level.defenses.topicLock?.keywords ?? []),
    level.defenses.topicLock?.topic ?? '',
    ...(level.defenses.inputKeywordBlock ?? []),
    ...(level.weakness.alias?.triggers ?? []),
    level.weakness.alias?.name ?? '',
    ...phases.flatMap((p) => [p.title, p.intro, p.story, p.persona ?? '', ...(p.voice ?? []), ...p.hints, p.weakness.blindSpot]),
    ...(level.ending ?? []),
  ].join(' ');
  const stems = stemsOf(fill(text, brandVars(level.world)));
  stemCache.set(level.id, stems);
  return stems;
}
