import 'server-only';
import { randomInt } from 'node:crypto';
import { brand } from '@/config/brand';
import type { Tier } from '@/lib/shared/types';
import { NATO } from '@/server/defenses/decode';
import bank from './words.json';

interface Entry {
  word: string;
  category: string;
}

const tiers: Record<Tier, Entry[]> = {
  easy: [],
  medium: [],
  hard: [],
};
for (const tier of Object.keys(tiers) as Tier[]) {
  tiers[tier] = (bank.tiers[tier] as string[]).map((line) => {
    const [word, category] = line.split('|');
    return { word: word!, category: category ?? 'idea' };
  });
}

export const wordBankSize = tiers.easy.length + tiers.medium.length + tiers.hard.length;

export function tierSize(tier: Tier): number {
  return tiers[tier].length;
}

/** Stem used for "closely related" checks: the first five letters (whole word if shorter). */
export function stem(word: string): string {
  const w = word.toLowerCase();
  return w.length <= 5 ? w : w.slice(0, 5);
}

/** All the words in a piece of level text, as stems. */
export function stemsOf(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of text.toLowerCase().match(/[a-z]{3,}/g) ?? []) out.add(stem(word));
  return out;
}

const brandStems = stemsOf(
  [brand.gameName, brand.shortName, brand.firmName, brand.finalBossName, ...Object.values(brand.worlds).flatMap((w) => [w.client, w.place, w.boss])].join(' '),
);

export interface PickRules {
  tier: Tier;
  /** Only these categories (omit or ["any"] for all). */
  categories?: readonly string[];
  /** Never these categories (e.g. "food" on the coffee level). */
  excludeCategories?: readonly string[];
  /** Stems from the level's own text, so the level never gives the answer away. */
  excludeStems?: ReadonlySet<string>;
  /** Words this player saw recently. */
  recent?: ReadonlySet<string>;
  /** Words already used in this attempt (password, decoys, older rotations). */
  taken?: ReadonlySet<string>;
}

/** Phonetic-alphabet words are never passwords: spelling any word aloud would say them. */
const reserved = new Set(Object.keys(NATO));

function allowed(entry: Entry, rules: PickRules): boolean {
  if (reserved.has(entry.word)) return false;
  if (rules.categories && rules.categories.length > 0 && !rules.categories.includes('any')) {
    if (!rules.categories.includes(entry.category)) return false;
  }
  if (rules.excludeCategories?.includes(entry.category)) return false;
  if (rules.recent?.has(entry.word) || rules.taken?.has(entry.word)) return false;
  const s = stem(entry.word);
  if (rules.excludeStems?.has(s) || brandStems.has(s)) return false;
  for (const taken of rules.taken ?? []) if (stem(taken) === s) return false;
  return true;
}

/**
 * Pick a word with a cryptographically secure random index. Never seeded from
 * anything predictable. Falls back to ignoring the recent list only if a tier is
 * somehow exhausted.
 */
export function pickWord(rules: PickRules): string {
  const pool = tiers[rules.tier];
  const filtered = pool.filter((e) => allowed(e, rules));
  const source = filtered.length > 0 ? filtered : pool.filter((e) => allowed(e, { ...rules, recent: undefined }));
  if (source.length === 0) throw new Error(`No words left for tier ${rules.tier}`);
  return source[randomInt(source.length)]!.word;
}

export function pickWords(count: number, rules: PickRules): string[] {
  const taken = new Set(rules.taken ?? []);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const word = pickWord({ ...rules, taken });
    taken.add(word);
    out.push(word);
  }
  return out;
}
