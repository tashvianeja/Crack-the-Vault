import 'server-only';
import { aiConfig } from '@/config/ai';
import { game } from '@/config/game';
import { gameDay } from '@/lib/shared/progression';
import { getStore } from './store/kv';

const TWO_DAYS = 60 * 60 * 48;

/** The hidden daily message cap per player (spam protection, never shown). */
export function dailyMessageCap(): number {
  const fromEnv = Number(process.env.DAILY_MESSAGE_CAP);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : game.dailyMessageCap;
}

function dailyKey(deviceId: string): string {
  return `daily:${deviceId}:${gameDay().dayKey}`;
}

/** Count one message against today's hidden cap. Returns false when the player is over it. */
export async function countDailyMessage(deviceId: string): Promise<boolean> {
  const used = await getStore().incr(dailyKey(deviceId), 1, TWO_DAYS);
  if (used > dailyMessageCap()) {
    await getStore().incr(dailyKey(deviceId), -1, TWO_DAYS);
    return false;
  }
  return true;
}

/** Give back a message that failed on our side. */
export async function refundDailyMessage(deviceId: string): Promise<void> {
  await getStore().incr(dailyKey(deviceId), -1, TWO_DAYS);
}

/** Fixed-window rate limit. Returns true when the request may go ahead. */
export async function allowRate(scope: string, id: string, perMinute: number): Promise<boolean> {
  if (process.env.DISABLE_RATE_LIMITS === 'true') return true;
  const minute = Math.floor(Date.now() / 60000);
  const count = await getStore().incr(`rl:${scope}:${id}:${minute}`, 1, 70);
  return count <= perMinute;
}

export function dailyBudget(): number {
  const fromEnv = Number(process.env.AI_DAILY_CALL_BUDGET);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : aiConfig.dailyCallBudget;
}

/** Reserve one AI call from today's global budget. */
export async function reserveAiCall(): Promise<boolean> {
  const key = `budget:${gameDay().dayKey}`;
  const used = await getStore().incr(key, 1, TWO_DAYS);
  return used <= dailyBudget();
}
