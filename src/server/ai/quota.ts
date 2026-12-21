import 'server-only';
import { aiConfig, type ProviderEntry } from '@/config/ai';
import { getStore } from '@/server/store/kv';
import { activeProviders, modelFor, modelsOf } from './models';

/**
 * Each provider's daily budget and health. Free quotas are per model and reset
 * at the provider's own midnight (Gemini: Pacific time), so budgets are counted
 * per model and per provider day, not per game day.
 *
 * Health marks are shared by every player, since a provider's quota and outages
 * are the same for everyone:
 *  - a model whose daily quota ran out rests until the provider's next reset
 *  - a provider that is down, rate-limited for the minute, refusing the key or
 *    missing the model rests for `aiConfig.outageCooldownSeconds`
 */

const TWO_DAYS = 60 * 60 * 48;

// ------------------------------------------------------------ provider days

function zoneParts(zone: string, at: Date): { y: number; m: number; d: number; h: number; mi: number; s: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') % 24, mi: get('minute'), s: get('second') };
}

/** How far the zone's clock is ahead of UTC at this moment, in ms. */
function offsetMs(zone: string, at: Date): number {
  const p = zoneParts(zone, at);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(at.getTime() / 1000) * 1000;
}

/** The provider's quota day at this moment, as YYYY-MM-DD in its reset zone. */
export function quotaDay(zone: string, at: Date = new Date()): string {
  const p = zoneParts(zone, at);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/** The next midnight in the zone: when a quota that resets there comes back. */
export function nextQuotaReset(zone: string, at: Date = new Date()): Date {
  const p = zoneParts(zone, at);
  const midnight = Date.UTC(p.y, p.m - 1, p.d + 1);
  let guess = midnight - offsetMs(zone, at);
  // Daylight saving can change the offset before midnight: measure it again there.
  guess = midnight - offsetMs(zone, new Date(guess));
  return new Date(guess);
}

// ------------------------------------------------------------ providers and models

export { activeProviders, modelFor, modelsOf, type Purpose } from './models';

export function budgetPerModel(entry: ProviderEntry): number {
  const fromEnv = Number(process.env[entry.dailyBudgetEnv]);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : entry.dailyBudgetPerModel;
}

// ------------------------------------------------------------ budgets

export function budgetKey(entry: ProviderEntry, model: string, at: Date = new Date()): string {
  return `aibudget:${entry.id}:${model}:${quotaDay(entry.quotaResetZone, at)}`;
}

/** Reserve one call on this model from the provider's daily budget. False when it is used up. */
export async function reserveCall(entry: ProviderEntry, model: string): Promise<boolean> {
  const used = await getStore().incr(budgetKey(entry, model), 1, TWO_DAYS);
  if (used > budgetPerModel(entry)) {
    await getStore().incr(budgetKey(entry, model), -1, TWO_DAYS);
    return false;
  }
  return true;
}

// ------------------------------------------------------------ health

export type FailureKind = 'quota' | 'outage' | 'request';
export interface Rest {
  until: number;
  kind: 'quota' | 'outage';
}

// A mark holds the time (ms) the rest ends. Marks are plain numbers so one MGET reads them all.
const providerMarkKey = (entry: ProviderEntry) => `aiprov:down:${entry.id}`;
const modelMarkKey = (entry: ProviderEntry, model: string) => `aiprov:quota:${entry.id}:${model}`;

interface ModelState {
  entry: ProviderEntry;
  model: string;
  rest: Rest | null;
  used: number;
  budget: number;
}

/** Everything the routing needs about these providers' models, in one store read. */
async function readStates(entries: ProviderEntry[], only?: { entry: ProviderEntry; model: string }): Promise<ModelState[]> {
  const pairs = only ? [only] : entries.flatMap((entry) => modelsOf(entry).map((model) => ({ entry, model })));
  const keys = pairs.flatMap(({ entry, model }) => [providerMarkKey(entry), modelMarkKey(entry, model), budgetKey(entry, model)]);
  const values = await getStore().counters(keys);
  const now = Date.now();
  return pairs.map(({ entry, model }, i) => {
    const [down = 0, quota = 0, used = 0] = values.slice(i * 3, i * 3 + 3);
    const budget = budgetPerModel(entry);
    const rests: Rest[] = [];
    if (down > now) rests.push({ until: down, kind: 'outage' });
    if (quota > now) rests.push({ until: quota, kind: 'quota' });
    if (used >= budget) rests.push({ until: nextQuotaReset(entry.quotaResetZone).getTime(), kind: 'quota' });
    // Every reason to rest must clear before the model is back.
    const rest = rests.length ? rests.reduce((a, b) => (b.until > a.until ? b : a)) : null;
    return { entry, model, rest, used, budget };
  });
}

/**
 * The share of every active provider's daily budget still unused, 0 to 1. A
 * model that is out of today's quota counts as empty. The player allowance
 * shrinks with this number.
 */
export async function budgetLeftFraction(): Promise<number> {
  const states = await readStates(activeProviders());
  const total = states.reduce((n, s) => n + s.budget, 0);
  const left = states.reduce((n, s) => n + (s.rest?.kind === 'quota' ? 0 : Math.max(0, s.budget - s.used)), 0);
  return total > 0 ? left / total : 0;
}

/**
 * Record a failure. A used-up daily quota rests that model until the provider's
 * next reset; an outage rests the whole provider for the cooldown. A failure
 * that belongs to one request (a blocked or malformed reply) rests nothing.
 */
export async function recordFailure(entry: ProviderEntry, model: string, kind: FailureKind): Promise<void> {
  if (kind === 'request') return;
  const until = kind === 'quota' ? nextQuotaReset(entry.quotaResetZone).getTime() : Date.now() + aiConfig.outageCooldownSeconds * 1000;
  const ttl = Math.max(1, Math.ceil((until - Date.now()) / 1000));
  await getStore().set(kind === 'quota' ? modelMarkKey(entry, model) : providerMarkKey(entry), until, ttl);
}

/** When this provider's model can next be called, or null when it can be called now. */
export async function unavailableUntil(entry: ProviderEntry, model: string): Promise<Rest | null> {
  const [state] = await readStates([entry], { entry, model });
  return state?.rest ?? null;
}

/**
 * Whether any provider can write a guard reply right now. When none can,
 * the guard core is offline until the first one comes back.
 */
export async function guardAvailability(): Promise<{ available: true } | ({ available: false } & Rest)> {
  const entries = activeProviders();
  const states = await readStates(entries);
  let soonest: Rest | null = null;
  for (const entry of entries) {
    const rest = states.find((s) => s.entry === entry && s.model === modelFor(entry, 'guard'))?.rest ?? null;
    if (!rest) return { available: true };
    if (!soonest || rest.until < soonest.until) soonest = rest;
  }
  return soonest ? { available: false, ...soonest } : { available: false, until: Date.now(), kind: 'outage' };
}

/** Forget every health mark (tests, and a manual "try again now"). */
export async function clearHealthMarks(): Promise<void> {
  for (const entry of aiConfig.providers) {
    await getStore().del(providerMarkKey(entry));
    for (const model of modelsOf(entry)) await getStore().del(modelMarkKey(entry, model));
  }
}
