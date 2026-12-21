import 'server-only';
import { gameDay } from '@/lib/shared/progression';
import type { AiCoreStatus } from '@/lib/shared/types';
import { aiBlockedReason } from '@/server/ai/allowance';
import { aiMode } from '@/server/ai/providers';
import { guardAvailability } from '@/server/ai/quota';

/**
 * The guard core: whether the AI is in reach for this player right now. The
 * scripted engine answers either way; this only decides what the player is
 * told, the countdown they see, and whether a boss that needs an AI judge may
 * start.
 *
 * The core is offline when no provider can answer: Gemini and the Groq backup
 * are both resting after a failure or out of today's budget (src/server/ai/quota.ts).
 * The countdown runs to the first one back. It is also offline for one player
 * whose own daily allowance is used up.
 */

export type CoreDownReason = 'budget' | 'allowance' | 'outage';

/** Why the AI is out of reach for this player, or null when a call may go ahead. Dev mode (no keys) is never down. */
export async function coreDownReason(deviceId: string): Promise<CoreDownReason | null> {
  if (aiMode() === 'mock') return null;
  const providers = await guardAvailability();
  if (!providers.available) return providers.kind === 'quota' ? 'budget' : 'outage';
  return aiBlockedReason(deviceId);
}

/** What the player is told: online, or offline with the time full power returns. */
export async function aiCoreStatus(deviceId: string): Promise<AiCoreStatus> {
  if (aiMode() === 'mock') return { online: true, resumesAt: null };
  const providers = await guardAvailability();
  if (!providers.available) return { online: false, resumesAt: new Date(providers.until).toISOString() };
  // The allowance is daily: it comes back at the start of the next game day.
  if (await aiBlockedReason(deviceId)) return { online: false, resumesAt: gameDay().resetsAt.toISOString() };
  return { online: true, resumesAt: null };
}
