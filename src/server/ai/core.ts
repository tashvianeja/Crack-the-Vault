import 'server-only';
import { aiConfig } from '@/config/ai';
import { gameDay } from '@/lib/shared/progression';
import type { AiCoreStatus } from '@/lib/shared/types';
import { aiBlockedReason } from '@/server/ai/allowance';
import { aiMode } from '@/server/ai/providers';
import { getStore } from '@/server/store/kv';

/**
 * The guard core: whether the AI is in reach for this player right now. The
 * scripted engine answers either way; this only decides what the player is
 * told, the countdown they see, and whether a boss that needs an AI judge may
 * start.
 */

export const OUTAGE_KEY = 'aicore:outage';

export type CoreDownReason = 'budget' | 'allowance' | 'outage';

/** Until when the AI rests after every provider failed, or null. */
async function outageUntil(): Promise<number | null> {
  const until = await getStore().get<number>(OUTAGE_KEY);
  return typeof until === 'number' && until > Date.now() ? until : null;
}

/** Every provider failed at once: rest the AI for the configured cooldown. */
export async function markOutage(): Promise<void> {
  const seconds = aiConfig.core.outageCooldownSeconds;
  await getStore().set(OUTAGE_KEY, Date.now() + seconds * 1000, seconds);
}

/** Why the AI is out of reach for this player, or null when a call may go ahead. Dev mode (no keys) is never down. */
export async function coreDownReason(deviceId: string): Promise<CoreDownReason | null> {
  if (aiMode() === 'mock') return null;
  if (await outageUntil()) return 'outage';
  return aiBlockedReason(deviceId);
}

/** What the player is told: online, or offline with the time full power returns. */
export async function aiCoreStatus(deviceId: string): Promise<AiCoreStatus> {
  if (aiMode() === 'mock') return { online: true, resumesAt: null };
  const until = await outageUntil();
  if (until) return { online: false, resumesAt: new Date(until).toISOString() };
  // Budget and allowance are daily: both come back at the start of the next game day.
  if (await aiBlockedReason(deviceId)) return { online: false, resumesAt: gameDay().resetsAt.toISOString() };
  return { online: true, resumesAt: null };
}
