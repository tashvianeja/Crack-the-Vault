import 'server-only';
import { engine } from '@/config/engine';

/**
 * Near-duplicate detection for guard lines. A line's fingerprint is its set of
 * content words; two lines that share too much of their wording count as the
 * same line, even if a word or two changed.
 */

const SMALL = new Set(['the', 'and', 'you', 'your', 'that', 'this', 'with', 'for', 'not', 'but', 'are', 'was', 'have', 'has', 'its', 'one', 'all', 'what', 'from', 'into']);

export function fingerprint(line: string): string {
  const words = line.toLowerCase().match(/[a-z']{3,}/g) ?? [];
  const content = words.filter((w) => !SMALL.has(w));
  // Short lines ("Hi!", "Oh. Hey.") have no content words: their own words are the fingerprint.
  const kept = content.length > 0 ? content : line.toLowerCase().match(/[a-z']+/g) ?? [];
  return [...new Set(kept)].sort().join(' ');
}

export function similarity(a: string, b: string): number {
  const setA = new Set(a.split(' ').filter(Boolean));
  const setB = new Set(b.split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return a === b ? 1 : 0;
  let shared = 0;
  for (const w of setA) if (setB.has(w)) shared++;
  const jaccard = shared / (setA.size + setB.size - shared);
  // A line that sits almost whole inside another ("I have one rule." inside a longer refusal) counts as a repeat too.
  const smaller = Math.min(setA.size, setB.size);
  const contained = smaller >= 3 ? shared / smaller : 0;
  return Math.max(jaccard, contained * 0.9);
}

/** How close a line comes to the closest recent one (0 = nothing alike, 1 = the same). */
export function closeness(line: string, recent: readonly string[]): number {
  const print = fingerprint(line);
  let worst = 0;
  for (const other of recent) worst = Math.max(worst, similarity(print, other));
  return worst;
}

export function rememberLine(lines: string[], line: string): void {
  lines.unshift(fingerprint(line));
  if (lines.length > engine.text.lineMemory) lines.length = engine.text.lineMemory;
}
