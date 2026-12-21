import 'server-only';
import { categoryOf } from '@/server/wordbank/picker';
import data from './facts.json';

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

export function factsFor(raw: string): WordFacts {
  const word = raw.toLowerCase();
  const cached = cache.get(word);
  if (cached) return cached;
  const base = basicFacts(word);
  const row = rows[word];
  const facts: WordFacts = row
    ? {
        ...base,
        definition: usableDefinition(row[0]),
        pos: POS[row[1]] ?? 'noun',
        kind: row[2],
        syllables: row[3] || base.syllables,
        rhymes: row[4],
        nearRhymes: row[5] === 1,
        related: row[6],
        kin: row[7],
        partOf: row[8],
        parts: row[9],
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

export const wordDataSize = Object.keys(rows).length;
