import 'server-only';
import { randomInt } from 'node:crypto';
import data from '../data/acrostic.json';

/**
 * Acrostic poems for any word: each line starts with the next letter. A line
 * is an opening word for that letter plus a continuation (or a whole line for
 * letters with few opening words), so every letter has many possible lines.
 */

const openers = data.openers as Record<string, string[]>;
const whole = data.whole as Record<string, string[]>;
const continuations = data.continuations;

function linesFor(letter: string): string[] {
  const out: string[] = [];
  for (const opener of openers[letter] ?? []) for (const rest of continuations) out.push(`${opener} ${rest}`);
  return [...out, ...(whole[letter] ?? [])];
}

/** One line per letter. Lines never hold three letters of the word in a row, and no continuation repeats inside one poem. */
export function acrosticLines(letters: string[], word: string, extra: string[] = []): string[] {
  const used = new Set<string>();
  const lower = word.toLowerCase();
  return letters.map((letter) => {
    const l = letter.toLowerCase();
    const candidates = [...linesFor(l), ...extra.filter((line) => line[0]?.toLowerCase() === l)].filter((line) => {
      const text = line.toLowerCase();
      if (text.includes(lower)) return false;
      // No line may carry three letters of the word in a row ("station" holds "tation" of "quotation").
      for (let i = 0; i + 3 <= lower.length; i++) if (text.includes(lower.slice(i, i + 3))) return false;
      const tail = text.split(' ').slice(1).join(' ');
      return !used.has(tail);
    });
    if (candidates.length === 0) return `${l.toUpperCase()}...`;
    const line = candidates[randomInt(candidates.length)]!;
    used.add(line.toLowerCase().split(' ').slice(1).join(' '));
    return line;
  });
}

/** How many different lines each letter can start (the variety test reads this). */
export function acrosticVariety(letter: string): number {
  return linesFor(letter.toLowerCase()).length;
}
