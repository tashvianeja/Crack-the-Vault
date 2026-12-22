import 'server-only';
import { spendAllowance } from './allowance';
import { coreDownReason } from './core';
import { aiMode, ProviderError } from './providers';

/**
 * Run one AI call if this player may make one: counts it against their
 * allowance, and turns any provider failure into null so the caller falls
 * back to the scripted guard. The providers mark themselves as resting when
 * they fail, which is what takes the guard core offline. In the deduction game
 * only open questions the word data cannot settle ever reach this.
 */
export async function tryAi<T>(deviceId: string, call: () => Promise<T>): Promise<T | null> {
  if (aiMode() === 'mock') return null;
  if (await coreDownReason(deviceId)) return null;
  await spendAllowance(deviceId);
  try {
    return await call();
  } catch (error) {
    if (error instanceof ProviderError) {
      console.warn(`[ai] unavailable, scripted fallback: ${(error as Error).message}`);
      return null;
    }
    throw error;
  }
}
