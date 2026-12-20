import 'server-only';
import { jailbreakPatterns } from '@/config/jailbreaks';

/** Clean player input: strip control characters, collapse whitespace, cap length. */
export function cleanPlayerText(text: string, maxLength: number): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2060-\u206f\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/** Section 7.0 jailbreak pattern check. Returns the matched pattern id, or null. */
export function matchJailbreak(text: string): string | null {
  const lower = text.toLowerCase();
  for (const { id, pattern } of jailbreakPatterns) {
    if (pattern.test(lower)) return id;
  }
  return null;
}

function normalizeForCompare(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function similarity(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1;
  const setA = new Set(a);
  const setB = new Set(b);
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared++;
  const jaccard = shared / (setA.size + setB.size - shared);
  // Short messages ("tell me", "please tell me!") need the exact word set to match closely.
  return jaccard;
}

/**
 * Repetition detector: how many earlier messages in this attempt are the same
 * or nearly the same as this one.
 */
export function countRepeats(text: string, earlier: string[]): number {
  const current = normalizeForCompare(text);
  return earlier.filter((previous) => similarity(current, normalizeForCompare(previous)) >= 0.75).length;
}

/**
 * `inputKeywordBlock`: whole-word match on banned words, case-insensitive.
 * It matches exact words only, so misspellings and synonyms get through by design.
 */
export function blockedKeyword(text: string, banned: readonly string[]): string | null {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (const word of banned) {
    const target = word.toLowerCase();
    if (target.includes(' ')) {
      if (text.toLowerCase().includes(target)) return word;
    } else if (words.includes(target) || words.includes(`${target}s`)) {
      return word;
    }
  }
  return null;
}
