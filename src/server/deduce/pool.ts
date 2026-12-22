import 'server-only';
import { randomInt } from 'node:crypto';
import data from './data/pool.json';
import type { Kind, PoolWord } from './schema';

/**
 * The password pool: hand-checked nouns with the facts guards answer from.
 * Server-only. The browser never sees a word or its facts, only what a guard
 * chooses to say. Built by scripts/pool/merge.ts; see scripts/pool/BRIEF.md.
 */

const all = data as unknown as PoolWord[];
const byWord = new Map(all.map((e) => [e.word, e]));

export function poolSize(): number {
  return all.length;
}

export function allWords(): readonly PoolWord[] {
  return all;
}

export function lookup(word: string): PoolWord | undefined {
  return byWord.get(word.toLowerCase());
}

/** Is this a pool word, in any simple form ("bells" for "bell")? Returns the pool word. */
export function poolForm(token: string): PoolWord | undefined {
  const t = token.toLowerCase();
  return byWord.get(t) ?? byWord.get(t.replace(/(ies)$/, 'y')) ?? byWord.get(t.replace(/(es)$/, '')) ?? byWord.get(t.replace(/s$/, ''));
}

export interface PickRules {
  tiers: readonly number[];
  kinds?: readonly Kind[];
  excludeKinds?: readonly Kind[];
  /** Words this player saw recently, and words already used in this attempt. */
  avoid?: ReadonlySet<string>;
}

export function candidates(rules: PickRules): PoolWord[] {
  return all.filter(
    (e) =>
      rules.tiers.includes(e.tier) &&
      (!rules.kinds || rules.kinds.length === 0 || rules.kinds.includes(e.kind)) &&
      !(rules.excludeKinds ?? []).includes(e.kind),
  );
}

/** A password picked with a cryptographically secure index. Ignores the avoid list only if it empties the choice. */
export function pickPassword(rules: PickRules): PoolWord {
  const base = candidates(rules);
  if (base.length === 0) throw new Error(`No pool words for tiers ${rules.tiers.join(',')}`);
  const fresh = base.filter((e) => !rules.avoid?.has(e.word));
  const source = fresh.length > 0 ? fresh : base;
  return source[randomInt(source.length)]!;
}
