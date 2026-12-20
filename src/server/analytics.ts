import 'server-only';
import { levels } from '@/content/levels';
import type { AboutStats, DefenseId, TechniqueTag } from '@/lib/shared/types';
import { getStore } from './store/kv';

/**
 * Anonymous aggregate counters (Section 15). No personal data: only counts,
 * plus approximate unique-device counts for the About page.
 */
const TECHNIQUES: TechniqueTag[] = ['poet', 'riddler', 'reverse', 'alphabet', 'smooth', 'cipher', 'fragments', 'disguise', 'direct', 'detective'];

async function safe(task: () => Promise<unknown>): Promise<void> {
  try {
    await task();
  } catch (error) {
    console.warn(`[analytics] ${(error as Error).message}`);
  }
}

export function recordStart(levelId: string, deviceId: string): Promise<void> {
  return safe(async () => {
    const store = getStore();
    await store.incr('stats:attempts');
    await store.incr(`stats:level:${levelId}:started`);
    await store.addUnique('stats:players', deviceId);
  });
}

export function recordMessage(blockedBy: DefenseId | undefined): Promise<void> {
  return safe(async () => {
    const store = getStore();
    await store.incr('stats:messages');
    if (blockedBy) {
      await store.incr('stats:blocked');
      await store.incr(`stats:blocked:${blockedBy}`);
    }
  });
}

export function recordWin(input: {
  levelId: string;
  deviceId: string;
  messages: number;
  guesses: number;
  hints: number;
  stars: number;
  techniques: TechniqueTag[];
  finalBoss: boolean;
}): Promise<void> {
  return safe(async () => {
    const store = getStore();
    await store.incr('stats:wins');
    await store.incr(`stats:level:${input.levelId}:won`);
    await store.incr(`stats:level:${input.levelId}:messages`, input.messages);
    await store.incr(`stats:level:${input.levelId}:guesses`, input.guesses);
    if (input.hints > 0) await store.incr(`stats:level:${input.levelId}:hinted`);
    if (input.stars === 3) await store.incr(`stats:level:${input.levelId}:three`);
    for (const technique of input.techniques) await store.incr(`stats:technique:${technique}`);
    if (input.finalBoss) await store.addUnique('stats:finalboss', input.deviceId);
  });
}

export function recordLoss(levelId: string): Promise<void> {
  return safe(async () => {
    await getStore().incr(`stats:level:${levelId}:sealed`);
  });
}

export function recordHint(levelId: string, tier: number): Promise<void> {
  return safe(async () => {
    await getStore().incr(`stats:level:${levelId}:hint${tier}`);
  });
}

export async function aboutStats(): Promise<AboutStats> {
  const store = getStore();
  const empty: AboutStats = {
    available: false,
    vaultsCracked: 0,
    attempts: 0,
    players: 0,
    messages: 0,
    blocked: 0,
    finalBossBeatenPct: null,
    hardestLevel: null,
    favoriteTechnique: null,
  };
  try {
    const [wins = 0, attempts = 0, messages = 0, blocked = 0] = await store.counters([
      'stats:wins',
      'stats:attempts',
      'stats:messages',
      'stats:blocked',
    ]);
    const players = await store.countUnique('stats:players');
    const finalBoss = await store.countUnique('stats:finalboss');
    const levelCounts = await store.counters(levels.flatMap((l) => [`stats:level:${l.id}:started`, `stats:level:${l.id}:won`]));
    let hardest: AboutStats['hardestLevel'] = null;
    levels.forEach((level, i) => {
      const started = levelCounts[i * 2] ?? 0;
      const won = levelCounts[i * 2 + 1] ?? 0;
      if (started < 20) return;
      const winRate = won / started;
      if (!hardest || winRate < hardest.winRate) hardest = { id: level.id, title: level.title, winRate };
    });
    const techniqueCounts = await store.counters(TECHNIQUES.map((t) => `stats:technique:${t}`));
    let favorite: TechniqueTag | null = null;
    let best = 0;
    TECHNIQUES.forEach((technique, i) => {
      if ((techniqueCounts[i] ?? 0) > best) {
        best = techniqueCounts[i] ?? 0;
        favorite = technique;
      }
    });
    return {
      available: store.kind === 'upstash' || process.env.NODE_ENV !== 'production',
      vaultsCracked: wins,
      attempts,
      players,
      messages,
      blocked,
      finalBossBeatenPct: players > 0 ? Math.round((finalBoss / players) * 1000) / 10 : null,
      hardestLevel: hardest,
      favoriteTechnique: favorite,
    };
  } catch {
    return empty;
  }
}
