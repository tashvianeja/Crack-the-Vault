import 'server-only';
import { commonWords, knownWords } from '@/server/worddata';
import { lexicon } from './lexicon';

/**
 * Turn what a player typed into text the intent rules can read: lowercase,
 * straight quotes, slang and contractions spelled out, stretched words
 * ("pleeease") shrunk, and typos in the game's key words repaired ("spel",
 * "riddel", "pasword"). Every repair is counted, because each one makes the
 * reading a little less certain.
 */

export interface Normalized {
  text: string;
  /** What was changed, for the AI log and the confidence score. */
  fixes: string[];
}

const EMOJI_WORDS: [RegExp, string][] = [
  [/[\u{1F602}\u{1F923}\u{1F606}\u{1F605}]/gu, ' lol '],
  [/\u{1F64F}/gu, ' please '],
  [/[\u2764\u{1F496}\u{1F60D}\u{1F970}]/gu, ' love '],
  [/[\u{1F621}\u{1F620}\u{1F92C}]/gu, ' angry '],
  [/[\u{1F622}\u{1F62D}]/gu, ' sad '],
];

/** Optimal string alignment distance: edits, with swapped neighbours counting as one. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[a.length]![b.length]!;
}

let vocab: Set<string> | null = null;
function vocabulary(): Set<string> {
  if (!vocab) vocab = new Set([...commonWords(), ...knownWords(), ...lexicon.keywords]);
  return vocab;
}

/** "pleeease" -> "please", "soooo" -> "so": try two of the letter, then one, and keep a real word if either is one. */
function unstretch(token: string): string {
  if (!/([a-z])\1\1/.test(token)) return token;
  const two = token.replace(/([a-z])\1{2,}/g, '$1$1');
  const one = token.replace(/([a-z])\1{2,}/g, '$1');
  const words = vocabulary();
  if (words.has(two)) return two;
  if (words.has(one)) return one;
  // Doubled letters elsewhere ("pleeaase"): shrink every run and check again.
  const flat = token.replace(/([a-z])\1+/g, '$1');
  if (words.has(flat)) return flat;
  return one;
}

/** The game keyword this token is a typo of, if any. Real words are left alone. */
export function repairTypo(token: string): string | null {
  if (token.length < 4 || vocabulary().has(token) || !/^[a-z]+$/.test(token)) return null;
  const limit = token.length >= 8 ? 2 : 1;
  let best: string | null = null;
  let bestDistance = limit + 1;
  for (const keyword of lexicon.keywords) {
    // Typos almost never hit the first letter; insisting on it keeps the repair honest.
    if (keyword[0] !== token[0] || Math.abs(keyword.length - token.length) > limit) continue;
    const distance = editDistance(token, keyword, limit);
    if (distance < bestDistance) {
      best = keyword;
      bestDistance = distance;
    }
  }
  return best;
}

const LETTER_U = /\b((?:with|letter|letters|contain|contains|containing|include|includes|has|have|an?|is|and|or|the) (?:the letter |letter )?)u\b(?=\s*(?:[?.!,]|$|and\b|or\b|in it\b|anywhere\b|somewhere\b))/g;

export function normalize(raw: string): Normalized {
  const fixes: string[] = [];
  let text = raw.toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...');
  for (const [pattern, word] of EMOJI_WORDS) text = text.replace(pattern, word);
  // Remaining emoji and pictographs carry no meaning the rules can use.
  text = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ');

  text = text.replace(/[a-z]+/g, (token) => {
    const fixed = unstretch(token);
    if (fixed !== token) fixes.push(`${token}>${fixed}`);
    return fixed;
  });

  // In a question about letters, a lone "u" after "with", "letter", "a"... is the letter U ("does it start with u"), not "you".
  const aboutLetters = /\b(start|starts|begin|begins|end|ends|letter|letters|contain|contains|vowel)\b/.test(text);
  if (aboutLetters) text = text.replace(LETTER_U, '$1\u0000');
  for (const [pattern, replacement] of lexicon.slang) {
    text = text.replace(pattern, (match) => {
      if (match !== replacement) fixes.push(`${match}>${replacement}`);
      return replacement;
    });
  }

  text = text.replace(/\u0000/g, 'u');
  text = text.replace(/[a-z]+/g, (token) => {
    const fixed = repairTypo(token);
    if (!fixed) return token;
    fixes.push(`${token}>${fixed}`);
    return fixed;
  });

  text = text.replace(/[ \t]+/g, ' ').trim();
  // Contractions spelled out are not typos: they do not lower confidence.
  return { text, fixes: fixes.filter((f) => !/^[a-z]+'?[a-z]*>(\w+ (not|is|am|are|us))$/.test(f)) };
}
