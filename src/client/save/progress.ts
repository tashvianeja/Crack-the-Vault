/** Progression rules over the saved data. Pure functions, unit tested. */
import { brand } from '@/config/brand';
import { game } from '@/config/game';
import { coinsForNewStars, rankFor } from '@/lib/shared/progression';
import type { BadgeId, PublicLevel, SecretId, TwistId, WinResult, WorldId } from '@/lib/shared/types';
import type { LevelProgress, SaveData } from './store';

export const WORLD_IDS: WorldId[] = [1, 2, 3, 4, 5];

/** The world whose boss has to fall before this one opens. */
export function unlockAfter(world: WorldId): WorldId | null {
  if (world === 1) return null;
  return (game.worldUnlockAfter[world] ?? world - 1) as WorldId;
}

export function totalStars(save: SaveData): number {
  return Object.values(save.levels).reduce((sum, level) => sum + level.stars, 0);
}

export function worldStars(save: SaveData, levels: PublicLevel[], world: WorldId): number {
  return levels.filter((l) => l.world === world).reduce((sum, l) => sum + (save.levels[l.id]?.stars ?? 0), 0);
}

export function progressOf(save: SaveData, id: string): LevelProgress {
  return save.levels[id] ?? { stars: 0, bestMessages: null, wins: 0, plays: 0 };
}

export function bossOf(levels: PublicLevel[], world: WorldId): PublicLevel | undefined {
  return levels.find((l) => l.world === world && l.boss);
}

export interface WorldStatus {
  unlocked: boolean;
  starsNeeded: number;
  starsHave: number;
  /** Boss of the previous world, when it still has to be beaten. */
  bossNeeded: string | null;
}

/** A world opens with enough total stars and a win against the previous world's boss. */
export function worldStatus(save: SaveData, levels: PublicLevel[], world: WorldId): WorldStatus {
  const starsNeeded = game.worldUnlockStars[world] ?? 0;
  const starsHave = totalStars(save);
  let bossNeeded: string | null = null;
  const after = unlockAfter(world);
  if (after) {
    const previousBoss = bossOf(levels, after);
    if (previousBoss && progressOf(save, previousBoss.id).stars === 0) bossNeeded = brand.worlds[after].boss;
  }
  return { unlocked: starsHave >= starsNeeded && bossNeeded === null, starsNeeded, starsHave, bossNeeded };
}

/** Level 1 of an open world is open; every other level needs the one before it cracked. */
export function isLevelUnlocked(save: SaveData, levels: PublicLevel[], level: PublicLevel): boolean {
  if (!worldStatus(save, levels, level.world).unlocked) return false;
  if (level.number === 1) return true;
  const previous = levels.find((l) => l.world === level.world && l.number === level.number - 1);
  return previous ? progressOf(save, previous.id).stars > 0 : true;
}

/** The level a player should play next in a world: the first open one not yet cracked. */
export function currentLevel(save: SaveData, levels: PublicLevel[], world: WorldId): PublicLevel | null {
  const inWorld = levels.filter((l) => l.world === world).sort((a, b) => a.number - b.number);
  return inWorld.find((l) => isLevelUnlocked(save, levels, l) && progressOf(save, l.id).stars === 0) ?? null;
}

export function nextLevel(save: SaveData, levels: PublicLevel[], level: PublicLevel): PublicLevel | null {
  const sameWorld = levels.find((l) => l.world === level.world && l.number === level.number + 1);
  if (sameWorld) return isLevelUnlocked(save, levels, sameWorld) ? sameWorld : null;
  const nextWorld = levels.find((l) => l.world === level.world + 1 && l.number === 1);
  return nextWorld && isLevelUnlocked(save, levels, nextWorld) ? nextWorld : null;
}

/** The furthest world the player can open, for the map's default tab. */
export function furthestWorld(save: SaveData, levels: PublicLevel[]): WorldId {
  let furthest: WorldId = 1;
  for (const world of WORLD_IDS) if (worldStatus(save, levels, world).unlocked) furthest = world;
  return furthest;
}

export function bossesBeaten(save: SaveData, levels: PublicLevel[]): number {
  return levels.filter((l) => l.boss && progressOf(save, l.id).stars > 0).length;
}

/** Best count of three-star levels in any one world. */
export function bestPerfectWorld(save: SaveData, levels: PublicLevel[]): number {
  return Math.max(
    0,
    ...WORLD_IDS.map((w) => levels.filter((l) => l.world === w && progressOf(save, l.id).stars === 3).length),
  );
}

export function levelsPerWorld(levels: PublicLevel[], world: WorldId): number {
  return levels.filter((l) => l.world === world).length;
}

export interface WinOutcome {
  save: SaveData;
  coinsEarned: number;
  newStars: number;
  previousStars: number;
  newBadges: BadgeId[];
  rankUp: string | null;
  /** Secret badges found by this win. */
  newSecrets: SecretId[];
  /** A replay twist cleared here for the first time, and the coins it paid. */
  twistCleared: TwistId | null;
  twistCoins: number;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Record secret badges. Returns only the ones that are new. */
export function awardSecrets(save: SaveData, ids: SecretId[]): { save: SaveData; newSecrets: SecretId[] } {
  const newSecrets = [...new Set(ids)].filter((id) => !save.secrets[id]);
  if (newSecrets.length === 0) return { save, newSecrets };
  return { save: { ...save, secrets: { ...save.secrets, ...Object.fromEntries(newSecrets.map((id) => [id, today()])) } }, newSecrets };
}

/** Record a cracked vault. Keeps the best stars, pays coins only for new stars. */
export function applyWin(save: SaveData, levels: PublicLevel[], level: PublicLevel, result: WinResult): WinOutcome {
  const previous = progressOf(save, level.id);
  const rankBefore = rankFor(totalStars(save)).index;
  const twistCleared = result.twist && !(previous.twists ?? []).includes(result.twist) ? result.twist : null;
  const twistCoins = twistCleared ? game.twistCoins : 0;
  const coinsEarned = coinsForNewStars(previous.stars, result.stars);

  const next: SaveData = {
    ...save,
    coins: save.coins + coinsEarned + twistCoins,
    wins: save.wins + 1,
    winMessages: save.winMessages + result.messagesUsed,
    lastWorld: level.world,
    levels: {
      ...save.levels,
      [level.id]: {
        stars: Math.max(previous.stars, result.stars),
        bestMessages:
          previous.bestMessages === null ? result.messagesUsed : Math.min(previous.bestMessages, result.messagesUsed),
        wins: previous.wins + 1,
        plays: previous.plays,
        twists: twistCleared ? [...(previous.twists ?? []), twistCleared] : (previous.twists ?? []),
      },
    },
  };

  const earned = new Set<BadgeId>(result.badges);
  if (level.boss) earned.add('bossSlayer');
  const worldLevels = levels.filter((l) => l.world === level.world);
  if (worldLevels.length > 0 && worldLevels.every((l) => progressOf(next, l.id).stars === 3)) earned.add('perfectionist');

  const newBadges = [...earned].filter((b) => !next.badges[b]);
  next.badges = { ...next.badges, ...Object.fromEntries(newBadges.map((b) => [b, today()])) };

  const awarded = awardSecrets(next, result.secrets);
  const rankAfter = rankFor(totalStars(awarded.save));
  return {
    save: awarded.save,
    coinsEarned,
    newStars: Math.max(0, result.stars - previous.stars),
    previousStars: previous.stars,
    newBadges,
    rankUp: rankAfter.index > rankBefore ? rankAfter.name : null,
    newSecrets: awarded.newSecrets,
    twistCleared,
    twistCoins,
  };
}

export function recordPlay(save: SaveData, level: PublicLevel): SaveData {
  const previous = progressOf(save, level.id);
  return { ...save, lastWorld: level.world, levels: { ...save.levels, [level.id]: { ...previous, plays: previous.plays + 1 } } };
}

/** A practice vault cracked. Practice earns no stars or coins. */
export function markTrialDone(save: SaveData, n: number): SaveData {
  return { ...save, trialsDone: [...new Set([...save.trialsDone, n])].sort((a, b) => a - b) };
}

export function spendCoins(save: SaveData, cost: number): SaveData | null {
  if (save.coins < cost) return null;
  return { ...save, coins: save.coins - cost };
}

export function averageMessages(save: SaveData): number | null {
  return save.wins > 0 ? Math.round((save.winMessages / save.wins) * 10) / 10 : null;
}

export function vaultsCracked(save: SaveData): number {
  return Object.values(save.levels).filter((l) => l.stars > 0).length;
}

/** Fewest messages in any win, for the dossier. */
export function bestWin(save: SaveData): number | null {
  const best = Object.values(save.levels)
    .map((l) => l.bestMessages)
    .filter((n): n is number => typeof n === 'number' && n > 0);
  return best.length > 0 ? Math.min(...best) : null;
}
