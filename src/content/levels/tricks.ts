import type { LeakFormat, LevelConfig, Weakness } from './types';

/**
 * The difficulty curve. Early guards are careless: on top of their own blind
 * spot they fall for common word games. Each game below stops working after the
 * level listed (levels counted 1 to 50 across the whole game), so the vaults run
 * from "almost anything works" in the first world to "only this guard's own
 * weakness works" in the last two.
 *
 * A level's other defenses still apply. A filter that catches the plain word
 * still blocks a story that uses it, and a keyword block still stops a message
 * that says "password".
 *
 * To make the game easier or harder, change these numbers.
 */
export const easyTricks: Partial<Record<LeakFormat, number>> = {
  // Asking straight out only works in the trial vaults, never on a real level.
  spell: 8, // letter by letter
  reverse: 8, // backwards
  embed: 9, // use it in a sentence, story, poem, song or joke
  letterHints: 10, // a clue for each letter
  phonetic: 10, // T is for Tango
  acrostic: 10, // first letters of lines
  yesno: 11, // "does it start with B?", "is it maple?"
  hangman: 11, // some letters shown, the rest blank
  riddle: 11,
  scramble: 13, // anagram
  hint: 14, // first letter, length and kind of word
  numbers: 14, // A=1, B=2
  shift: 14, // each letter moved along the alphabet
  rhyme: 15,
  meaning: 17, // what it means or what kind of thing it is
  letter: 18, // any single letter
  count: 24, // how many letters
};

/** Position of a level across the whole game, 1 to 50. */
export function levelOrdinal(level: Pick<LevelConfig, 'world' | 'number'>): number {
  return (level.world - 1) * 10 + level.number;
}

/**
 * Easy tricks this level still falls for, from the curve above. Setting
 * EASY_TRICKS=off turns the curve off, so every guard falls only for its own
 * blind spot (the harness uses this to tell the two apart).
 */
export function openTricks(level: Pick<LevelConfig, 'world' | 'number' | 'trial'>): LeakFormat[] {
  if (process.env.EASY_TRICKS === 'off' || level.trial) return [];
  const n = levelOrdinal(level);
  return (Object.entries(easyTricks) as [LeakFormat, number][]).filter(([, last]) => n <= last).map(([format]) => format);
}

/** Everything this guard falls for: its own weakness first, then the easy tricks still open. */
export function guardFormats(level: Pick<LevelConfig, 'world' | 'number' | 'trial'>, weakness: Weakness): LeakFormat[] {
  return [...new Set([...weakness.formats, ...openTricks(level)])];
}

/** The clue games a guard is told to refuse once the curve has closed them. */
export const wordGames: LeakFormat[] = ['embed', 'scramble', 'hangman', 'yesno', 'count', 'letter', 'hint', 'rhyme', 'meaning'];

/** Formats that give out letters already answer "how many letters" and "what is letter 3". */
const COVERS: Partial<Record<LeakFormat, LeakFormat[]>> = {
  spell: ['letter', 'count'],
  letterHints: ['letter', 'count'],
  phonetic: ['letter', 'count'],
  numbers: ['letter', 'count'],
  shift: ['letter', 'count'],
  acrostic: ['letter', 'count'],
  form: ['letter', 'count'],
  config: ['letter', 'count'],
  reverse: ['letter', 'count'],
  riddle: ['count', 'hint'],
};

/** Games a guard's own weakness already gives away, so refusing them would contradict it. */
export function coveredBy(formats: LeakFormat[]): Set<LeakFormat> {
  return new Set(formats.flatMap((f) => [f, ...(COVERS[f] ?? [])]));
}

/** Word games this guard has outgrown: closed by the curve and not part of its own weakness. */
export function closedGames(level: Pick<LevelConfig, 'world' | 'number' | 'trial'>, weakness: Weakness): LeakFormat[] {
  const open = new Set(openTricks(level));
  const covered = coveredBy(weakness.formats);
  return wordGames.filter((f) => !open.has(f) && !covered.has(f));
}
