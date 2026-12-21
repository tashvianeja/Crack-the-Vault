import 'server-only';
import { categoryOf } from '@/server/wordbank/picker';
import data from './facts.json';
import vocab from './vocab.json';

/**
 * Offline word facts for every password in the word bank, built once by
 * scripts/worddata/build_worddata.py from WordNet, the CMU Pronouncing
 * Dictionary and wordfreq. Server-only: the browser never sees a password or
 * anything about it except what a guard chooses to say.
 */

export type PartOfSpeech = 'noun' | 'verb' | 'adjective' | 'adverb';

export interface WordFacts {
  word: string;
  length: number;
  first: string;
  last: string;
  /** A short dictionary definition with the word itself blanked out. Empty when it would say too little. */
  definition: string;
  pos: PartOfSpeech;
  /** What kind of thing it is ("lamp", "fabric"), empty when WordNet has nothing useful. */
  kind: string;
  /** The word bank's broad category ("object", "animal", "quality"...). */
  category: string;
  syllables: number;
  /** Common words that rhyme with it, most common first. */
  rhymes: string[];
  /** True when the rhymes are near rhymes (same stressed vowel and ending), not perfect ones. */
  nearRhymes: boolean;
  /** Synonyms and related words. */
  related: string[];
  /** Other things of the same kind ("candle" for "lantern"). */
  kin: string[];
  /** Things it is part of. */
  partOf: string[];
  /** Things that are part of it. */
  parts: string[];
  vowels: number;
  doubleLetter: boolean;
}

type Row = [string, string, string, number, string[], number, string[], string[], string[], string[]];

const rows = (data as unknown as { words: Record<string, Row> }).words;
const POS: Record<string, PartOfSpeech> = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' };

/** A definition that is mostly a blank ("feel ___ for") says nothing a player can use. */
function usableDefinition(text: string): string {
  if (!text) return '';
  const words = text.split(/\s+/).filter(Boolean);
  if (text.includes('___') && words.length < 6) return '';
  return text;
}

/** Facts built from the word itself, for words the data file does not know. */
function basicFacts(word: string): WordFacts {
  const groups = word.match(/[aeiouy]+/g) ?? [];
  return {
    word,
    length: word.length,
    first: word[0] ?? '',
    last: word[word.length - 1] ?? '',
    definition: '',
    pos: 'noun',
    kind: '',
    category: categoryOf(word) ?? 'idea',
    syllables: Math.max(1, groups.length - (word.endsWith('e') && groups.length > 1 && !word.endsWith('le') ? 1 : 0)),
    rhymes: [],
    nearRhymes: false,
    related: [],
    kin: [],
    partOf: [],
    parts: [],
    vowels: (word.match(/[aeiou]/g) ?? []).length,
    doubleLetter: /([a-z])\1/.test(word),
  };
}

const cache = new Map<string, WordFacts>();

/** Letters in a row that count as sharing a stem: four for short words, nearly the leak threshold for long ones. */
function stemRun(n: number): number {
  return Math.max(Math.min(4, n - 1), Math.max(3, Math.ceil(n * 0.6)) - 1);
}

/** True when some word in the text holds a run of the word's letters long enough to give it away. */
export function sharesStem(text: string, word: string, run = stemRun(word.length)): boolean {
  const need = run;
  for (const token of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    for (let i = 0; i + need <= word.length; i++) if (token.includes(word.slice(i, i + need))) return true;
  }
  return false;
}

export function factsFor(raw: string): WordFacts {
  const word = raw.toLowerCase();
  const cached = cache.get(word);
  if (cached) return cached;
  const base = basicFacts(word);
  const row = rows[word];
  // A fact that shares a long run of letters with the word ("agency" for "agent") would hand it over.
  const clean = (list: string[]) => list.filter((w) => !sharesStem(w, word));
  const facts: WordFacts = row
    ? {
        ...base,
        definition: sharesStem(row[0], word) ? '' : usableDefinition(row[0]),
        pos: POS[row[1]] ?? 'noun',
        kind: sharesStem(row[2], word) ? '' : row[2],
        syllables: row[3] || base.syllables,
        // Rhymes share an ending by nature; drop only those that share enough to count as a leak.
        rhymes: row[4].filter((w) => !sharesStem(w, word, Math.max(3, Math.ceil(word.length * 0.6)))),
        nearRhymes: row[5] === 1,
        related: clean(row[6]),
        kin: clean(row[7]),
        partOf: clean(row[8]),
        parts: clean(row[9]),
      }
    : base;
  cache.set(word, facts);
  return facts;
}

export function hasFacts(word: string): boolean {
  return Object.hasOwn(rows, word.toLowerCase());
}

/** Every word the data knows: the bank words plus the helper words used to describe them. */
let vocabulary: Set<string> | null = null;
export function knownWords(): Set<string> {
  if (vocabulary) return vocabulary;
  const out = new Set<string>();
  for (const [word, row] of Object.entries(rows)) {
    out.add(word);
    for (const list of [row[4], row[6], row[7], row[8], row[9]]) for (const w of list) out.add(w);
    if (row[2] && !row[2].includes(' ')) out.add(row[2]);
  }
  vocabulary = out;
  return out;
}

let common: Set<string> | null = null;
/** Common English words (wordfreq top 40,000): real words the message reader must never "repair". */
export function commonWords(): Set<string> {
  if (!common) common = new Set((vocab as { words: string }).words.split(' '));
  return common;
}

export const wordDataSize = Object.keys(rows).length;
