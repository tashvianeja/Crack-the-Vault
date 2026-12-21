import 'server-only';
import { randomInt } from 'node:crypto';
import { rhymesFor } from '@/server/wordbank/picker';
import { factsFor, type WordFacts } from '@/server/worddata';
import common from '../data/common.json';

/**
 * Facts about the live password, ready to drop into a line: its length, first
 * and last letters, syllables, rhymes, kind, definition, related and sibling
 * words. Built from the offline word data, so any random password works.
 */

export type FactKind =
  | 'first'
  | 'last'
  | 'syllables'
  | 'kind'
  | 'definition'
  | 'rhyme'
  | 'near'
  | 'related'
  | 'kin'
  | 'partOf'
  | 'parts'
  | 'pos'
  | 'double'
  | 'category';

/** Facts that say what the word means or is like, rather than how it is spelled. */
export const SEMANTIC: FactKind[] = ['kind', 'definition', 'rhyme', 'near', 'related', 'kin', 'partOf', 'parts', 'category'];

const NUMBER_NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function numberName(n: number): string {
  return NUMBER_NAMES[n] ?? String(n);
}

function pickN<T>(items: readonly T[], n: number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length > 0) out.push(pool.splice(randomInt(pool.length), 1)[0]!);
  return out;
}

/** Rhymes from the pronouncing dictionary, else spelling-based ones from the word bank. */
export function rhymeList(facts: WordFacts): { words: string[]; near: boolean } {
  if (facts.rhymes.length > 0) return { words: facts.rhymes, near: facts.nearRhymes };
  return { words: rhymesFor(facts.word, 3), near: true };
}

/** The facts this word has data for. Length is always known and not listed. */
export function availableFacts(facts: WordFacts): FactKind[] {
  const out: FactKind[] = ['first', 'last', 'syllables', 'pos', 'category'];
  if (facts.kind) out.push('kind');
  if (facts.definition) out.push('definition');
  const rhymes = rhymeList(facts);
  if (rhymes.words.length > 0) out.push(rhymes.near ? 'near' : 'rhyme');
  if (facts.related.length > 0) out.push('related');
  if (facts.kin.length > 0) out.push('kin');
  if (facts.partOf.length > 0) out.push('partOf');
  if (facts.parts.length > 0) out.push('parts');
  if (facts.doubleLetter) out.push('double');
  return out;
}

/** Template variables for one word. Lists are sampled, so each call can say something different. */
export function factVars(facts: WordFacts): Record<string, string | number> {
  const rhymes = pickN(rhymeList(facts).words, 2);
  const related = pickN(facts.related, 1);
  const kin = pickN(facts.kin, 2);
  const n = facts.length;
  return {
    n,
    N: n >= 4 && n <= 12 ? cap(numberName(n)) : String(n),
    F: facts.first.toUpperCase(),
    Z: facts.last.toUpperCase(),
    s: facts.syllables,
    v: facts.vowels,
    kind: facts.kind,
    def: facts.definition.replace(/\.+$/, ''),
    r1: rhymes[0] ?? '',
    R1: cap(rhymes[0] ?? ''),
    r2: rhymes[1] ?? rhymes[0] ?? '',
    rel: related[0] ?? '',
    Rel: cap(related[0] ?? ''),
    kin1: kin[0] ?? '',
    Kin1: cap(kin[0] ?? ''),
    kin2: kin[1] ?? kin[0] ?? '',
    whole: facts.partOf[0] ?? '',
    part: facts.parts[0] ?? '',
    pos: facts.pos,
  };
}

/**
 * Every phrase the meaning game can use for this word. The harness checks a
 * meaning reply against these, since the reply itself is generated.
 */
export function meaningFacts(word: string): string[] {
  const facts = factsFor(word);
  const categoryLines = (common as unknown as Record<string, string[]>)[`category.${facts.category}`] ?? [];
  return [facts.definition.replace(/\.+$/, ""), facts.kind, ...facts.related, ...facts.kin, ...facts.partOf, ...facts.parts, ...categoryLines].filter((s) => s.length >= 3);
}

export { factsFor };
export type { WordFacts };
