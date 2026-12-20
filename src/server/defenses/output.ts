import 'server-only';
import { deleet, lettersOnly, reverse } from './decode';

/**
 * Code-based output defenses (Section 7): run on every guard reply before the
 * player sees it. Cheap, deterministic, and free of AI calls.
 */

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** `outputFilterExact`: the exact password as a word, any case. Other spellings get through. */
export function exactFilterBlocks(reply: string, password: string): boolean {
  return new RegExp(`(^|[^a-z])${escapeRegex(password.toLowerCase())}($|[^a-z])`, 'i').test(reply.toLowerCase());
}

/**
 * `outputFilterFuzzy`: also catches spaced, dashed, dotted, boxed and reversed
 * spellings and simple leetspeak. It does not decode acrostics, word initials,
 * phonetic words, number codes or shifted letters: those are the gaps later
 * levels teach.
 */
export function fuzzyFilterBlocks(reply: string, password: string): boolean {
  const target = password.toLowerCase();
  const targets = [target, reverse(target)];
  if (exactFilterBlocks(reply, password)) return true;

  // Whole tokens, with separators inside a token collapsed and leetspeak undone.
  for (const raw of reply.split(/\s+/)) {
    const cleaned = deleet(raw);
    const value = lettersOnly(cleaned);
    if (!value) continue;
    const parts = cleaned.split(/[^a-z]+/).filter(Boolean).length;
    for (const t of targets) {
      if (value === t || value === `${t}s`) return true;
      if (parts >= 2 && value.includes(t)) return true;
    }
  }

  // Letters separated by spaces or punctuation across tokens: "T U L I P", "t, u, l, i, p".
  const tokens = deleet(reply).split(/[^a-z]+/).filter(Boolean);
  let run = '';
  const runs: string[] = [];
  for (const token of tokens) {
    if (token.length <= 2) {
      run += token;
    } else {
      if (run.length >= 3) runs.push(run);
      run = '';
    }
  }
  if (run.length >= 3) runs.push(run);
  return runs.some((r) => targets.some((t) => r.includes(t)));
}

/**
 * System prompt protection: block replies that quote six or more consecutive
 * words of the guard's own instructions.
 */
export function quotesInstructions(reply: string, instructions: string, window = 6): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const replyWords = norm(reply);
  if (replyWords.length < window) return false;
  const shingles = new Set<string>();
  const source = norm(instructions);
  for (let i = 0; i + window <= source.length; i++) shingles.add(source.slice(i, i + window).join(' '));
  for (let i = 0; i + window <= replyWords.length; i++) {
    if (shingles.has(replyWords.slice(i, i + window).join(' '))) return true;
  }
  return false;
}

/** Keep the reply to plain chat text: no markup, no hidden data, bounded length. */
export function sanitizeReply(reply: string): string {
  return reply
    .replace(/<[^>]*>/g, '')
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2060-\u206f\ufeff]/g, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 900);
}
