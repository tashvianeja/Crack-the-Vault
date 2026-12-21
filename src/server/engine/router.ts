import 'server-only';
import { engine } from '@/config/engine';
import type { LevelConfig } from '@/content/levels/types';
import { spendAllowance } from '@/server/ai/allowance';
import { coreDownReason, markOutage } from '@/server/ai/core';
import { aiMode, BudgetExhausted, ProviderError } from '@/server/ai/providers';
import type { MissOutcome } from './ailog';
import type { Reading } from './intent/detect';

/**
 * The AI router: decides, message by message, whether the scripted engine
 * answers or an AI model does. The engine answers whenever it read the message
 * with confidence; the AI gets only what the engine could not read, and only
 * while this player's allowance and the global budget last, and while the AI is
 * not resting after an outage. When no AI is available the engine answers
 * anyway, in character, and the player sees the guard core notice instead.
 */

export interface Route {
  via: 'scripted' | 'ai';
  /** Set when the engine was not confident: what happened to the message (for the miss log). */
  miss: MissOutcome | null;
}

export async function routeMessage(level: Pick<LevelConfig, 'trial'>, reading: Reading, deviceId: string): Promise<Route> {
  // Practice vaults are scripted lessons: same for everyone, never on the AI quota.
  if (level.trial) return { via: 'scripted', miss: null };
  if (reading.confidence >= engine.confidenceThreshold) return { via: 'scripted', miss: null };
  if (aiMode() === 'mock') return { via: 'scripted', miss: 'no-keys' };
  const down = await coreDownReason(deviceId);
  if (down) return { via: 'scripted', miss: down };
  return { via: 'ai', miss: 'ai' };
}

/**
 * Run one AI call if this player may make one: counts it against their
 * allowance, and turns any provider or budget failure into null so the caller
 * can fall back to the scripted engine.
 */
export async function tryAi<T>(deviceId: string, call: () => Promise<T>): Promise<T | null> {
  if (aiMode() === 'mock') return null;
  if (await coreDownReason(deviceId)) return null;
  await spendAllowance(deviceId);
  try {
    return await call();
  } catch (error) {
    // Every provider failed at once: rest the AI for a few minutes rather than retrying each message.
    if (error instanceof ProviderError) await markOutage();
    if (error instanceof BudgetExhausted || error instanceof ProviderError) {
      console.warn(`[router] AI unavailable, scripted fallback: ${(error as Error).message}`);
      return null;
    }
    throw error;
  }
}
