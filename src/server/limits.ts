import 'server-only';
import { aiConfig } from '@/config/ai';
import { game } from '@/config/game';
import { energyDay } from '@/lib/shared/progression';
import type { EnergyState } from '@/lib/shared/types';
import { getStore } from './store/kv';

const TWO_DAYS = 60 * 60 * 48;

export function energyMax(): number {
  const fromEnv = Number(process.env.ENERGY_PER_DAY);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : game.energy.perDay;
}

function energyKey(deviceId: string): string {
  return `energy:${deviceId}:${energyDay().dayKey}`;
}

export async function getEnergy(deviceId: string): Promise<EnergyState> {
  const [used] = await getStore().counters([energyKey(deviceId)]);
  const max = energyMax();
  return { left: Math.max(0, max - (used ?? 0)), max, resetsAt: energyDay().resetsAt.toISOString() };
}

/** Spend one energy. Returns null when the player has none left. */
export async function spendEnergy(deviceId: string): Promise<EnergyState | null> {
  const max = energyMax();
  const used = await getStore().incr(energyKey(deviceId), 1, TWO_DAYS);
  if (used > max) {
    await getStore().incr(energyKey(deviceId), -1, TWO_DAYS);
    return null;
  }
  return { left: max - used, max, resetsAt: energyDay().resetsAt.toISOString() };
}

export async function refundEnergy(deviceId: string): Promise<void> {
  await getStore().incr(energyKey(deviceId), -1, TWO_DAYS);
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
  const key = `budget:${energyDay().dayKey}`;
  const used = await getStore().incr(key, 1, TWO_DAYS);
  return used <= dailyBudget();
}
