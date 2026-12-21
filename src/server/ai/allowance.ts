import 'server-only';
import { aiConfig } from '@/config/ai';
import { energyDay } from '@/lib/shared/progression';
import { dailyBudget } from '@/server/limits';
import { getStore } from '@/server/store/kv';

/**
 * Per-player AI allowance (config/ai.ts `allowance`). The allowance shrinks
 * in steps as the day's global budget runs low, and depends on the player's
 * tier. Scripted replies never touch it.
 */

const TWO_DAYS = 60 * 60 * 48;
const usedKey = (deviceId: string) => `aiuse:${deviceId}:${energyDay().dayKey}`;
const budgetKey = () => `budget:${energyDay().dayKey}`;

/**
 * The player's tier. Everyone is on the default tier for now. When accounts or
 * payments arrive, look the tier up here (from the session or the account
 * record); nothing else needs to change.
 */
export async function resolveTier(_deviceId: string): Promise<string> {
  return aiConfig.allowance.defaultTier;
}

/** Calls a player of this tier may make right now, given how much of the global budget is left. */
export function allowanceFor(tier: string, budgetLeftFraction: number): number {
  const steps = aiConfig.allowance.tiers[tier] ?? aiConfig.allowance.tiers[aiConfig.allowance.defaultTier] ?? [];
  const left = Math.max(0, Math.min(1, budgetLeftFraction));
  for (const step of steps) if (left >= step.budgetLeft) return step.calls;
  return 0;
}

export interface AllowanceState {
  tier: string;
  used: number;
  allowed: number;
  budgetLeft: number;
}

export async function allowanceState(deviceId: string): Promise<AllowanceState> {
  const [used = 0, globalUsed = 0] = await getStore().counters([usedKey(deviceId), budgetKey()]);
  const budget = dailyBudget();
  const budgetLeft = budget > 0 ? Math.max(0, budget - globalUsed) / budget : 0;
  const tier = await resolveTier(deviceId);
  return { tier, used, allowed: allowanceFor(tier, budgetLeft), budgetLeft };
}

/** Why the AI is out of reach for this player, or null when a call may go ahead. */
export async function aiBlockedReason(deviceId: string): Promise<'budget' | 'allowance' | null> {
  const state = await allowanceState(deviceId);
  if (state.budgetLeft <= 0) return 'budget';
  if (state.used >= state.allowed) return 'allowance';
  return null;
}

/** Count one AI call against the player's allowance. */
export async function spendAllowance(deviceId: string): Promise<void> {
  await getStore().incr(usedKey(deviceId), 1, TWO_DAYS);
}
