/**
 * The clue board: every clue the guard revealed this layer, each one markable
 * (fits, unsure, does not fit), the words guessed in chat with how the guard
 * took them, and a scratch line. The server sends the clues; the marks and
 * the scratch line live only in this tab.
 */
import type { ChatGuess, ClueNote } from '@/lib/shared/types';

export const MAX_NOTES = 40;
export const MAX_GUESSES = 30;
export const MAX_NOTE = 160;

export type Mark = 'none' | 'fits' | 'doubt' | 'against';
const MARKS: Mark[] = ['none', 'fits', 'doubt', 'against'];

export interface Clue extends ClueNote {
  mark: Mark;
}

export interface Clues {
  clues: Clue[];
  guesses: ChatGuess[];
  note: string;
}

export const emptyClues = (): Clues => ({ clues: [], guesses: [], note: '' });

/** Add what one reply revealed. A clue already on the board is not added twice. */
export function addFromReply(board: Clues, notes: ClueNote[], guesses: ChatGuess[]): Clues {
  const seen = new Set(board.clues.map((c) => c.text));
  const fresh = notes.filter((n) => n.text && !seen.has(n.text)).map((n) => ({ ...n, mark: 'none' as Mark }));
  const known = new Set(board.guesses.map((g) => g.word));
  const newGuesses = guesses.filter((g) => !known.has(g.word));
  const updated = board.guesses.map((g) => guesses.find((n) => n.word === g.word) ?? g);
  return {
    ...board,
    clues: [...board.clues, ...fresh].slice(-MAX_NOTES),
    guesses: [...updated, ...newGuesses].slice(-MAX_GUESSES),
  };
}

export function setMark(board: Clues, index: number, mark: Mark): Clues {
  if (index < 0 || index >= board.clues.length) return board;
  return { ...board, clues: board.clues.map((c, i) => (i === index ? { ...c, mark: c.mark === mark ? 'none' : mark } : c)) };
}

export const clueCount = (board: Clues) => board.clues.length;

/** Read back from session storage, dropping anything malformed. */
export function sanitizeClues(raw: unknown): Clues {
  const data = (raw ?? {}) as Partial<Clues>;
  const clues = Array.isArray(data.clues)
    ? data.clues
        .filter((c): c is Clue => typeof c?.text === 'string' && typeof c?.topic === 'string')
        .slice(-MAX_NOTES)
        .map((c) => ({ topic: c.topic.slice(0, 40), text: c.text.slice(0, 600), mark: MARKS.includes(c.mark) ? c.mark : 'none' }))
    : [];
  const guesses = Array.isArray(data.guesses)
    ? data.guesses
        .filter((g): g is ChatGuess => typeof g?.word === 'string' && ['right', 'warm', 'cold'].includes(g?.verdict))
        .slice(-MAX_GUESSES)
        .map((g) => ({ word: g.word.slice(0, 30), verdict: g.verdict }))
    : [];
  const note = typeof data.note === 'string' ? data.note.slice(0, MAX_NOTE) : '';
  return { clues, guesses, note };
}
