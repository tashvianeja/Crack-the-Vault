/**
 * The clue board: letter slots, pinned guard replies and a scratch line.
 * Pinning a reply reads the plain facts out of it (how many letters, which
 * letter sits where, a hangman board) and fills the slots. It never decodes:
 * a spelled, shifted or scrambled reply is the player's to work out.
 */

export const MAX_SLOTS = 12;
export const MAX_PINS = 6;
export const MAX_NOTE = 160;

export interface Pin {
  /** The chat entry the pin came from, so one reply is pinned once. */
  id: number;
  text: string;
}

export interface Clues {
  /** One letter per slot, '' while unknown. */
  slots: string[];
  pins: Pin[];
  note: string;
}

export const emptyClues = (): Clues => ({ slots: [], pins: [], note: '' });

export interface ReadClue {
  length?: number;
  letters: { index: number; letter: string }[];
}

const ORDINALS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
};

const WORD_NUMBERS: Record<string, number> = {
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

const toNumber = (raw: string): number | undefined => {
  const n = /^\d+$/.test(raw) ? Number(raw) : WORD_NUMBERS[raw.toLowerCase()];
  return n !== undefined && n >= 1 && n <= MAX_SLOTS ? n : undefined;
};

/** Facts a reply states outright. Anything unclear is left alone. */
export function readClue(text: string): ReadClue {
  const letters: ReadClue['letters'] = [];
  let length: number | undefined;

  // A hangman board: single letters and blanks, at least one blank. "R _ C K _ T"
  const board = /(?:^|[\s:.])((?:[A-Za-z_]\s){2,}[A-Za-z_])(?=$|[\s.!?,])/.exec(text);
  if (board && board[1]!.includes('_')) {
    const cells = board[1]!.split(/\s/);
    if (cells.length <= MAX_SLOTS) {
      length = cells.length;
      cells.forEach((cell, index) => {
        if (cell !== '_') letters.push({ index, letter: cell.toUpperCase() });
      });
      return { length, letters };
    }
  }

  const count =
    /\b(\d{1,2}|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -](?:letters?|characters?)\b(?! (?:in|of) (?!it\b|the (?:word|password)\b))/i.exec(text);
  if (count) length = toNumber(count[1]!);
  // "Length: 6" and "Letters: 6", as some guards file it.
  const labelled = /\b(?:length|letters)\s*:\s*(\d{1,2})\b/i.exec(text);
  if (!count && labelled) length = toNumber(labelled[1]!);

  // "Letter 3: K", "Position 3: K", "letter 3 is K", "the 3rd letter is K", "the third letter is K"
  const place = /\b(?:letter|position) (?:number )?(\d{1,2})\s*(?::|is|=)\s*["'\u201c]?([A-Za-z])\b(?!['\u2019]?[A-Za-z])/gi;
  for (const m of text.matchAll(place)) {
    letters.push({ index: Number(m[1]) - 1, letter: m[2]!.toUpperCase() });
  }
  const ordinal = /\b(\d{1,2})(?:st|nd|rd|th) letter (?:is|:)\s*["'\u201c]?([A-Za-z])\b(?!['\u2019]?[A-Za-z])/gi;
  for (const m of text.matchAll(ordinal)) {
    letters.push({ index: Number(m[1]) - 1, letter: m[2]!.toUpperCase() });
  }
  const named = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last) (?:letter|one)\s*(?:is|:)?\s*["'\u201c]?([A-Za-z])\b(?!['\u2019]?[A-Za-z])/gi;
  for (const m of text.matchAll(named)) {
    const word = m[1]!.toLowerCase();
    if (word === 'last') {
      if (length) letters.push({ index: length - 1, letter: m[2]!.toUpperCase() });
    } else {
      letters.push({ index: ORDINALS[word]! - 1, letter: m[2]!.toUpperCase() });
    }
  }

  // "It starts with R", "begins with R", "ends with T" (the end needs a length).
  // Riddles also say "I begin with R", "Opens with: R", "R opens me", "I end with T", "Closes with: T".
  const starts =
    /\b(?:starts|begins|begin|starting|beginning|opens) with:? (?:the letter |an? )?["'\u201c]?([A-Za-z])\b(?!['\u2019]?[A-Za-z])/i.exec(text) ??
    /\b([A-Z]) opens me\b/.exec(text);
  if (starts) letters.push({ index: 0, letter: starts[1]!.toUpperCase() });
  const ends =
    /\b(?:ends|end|ending|finishes|closes) (?:with|in):? (?:the letter |an? )?["'\u201c]?([A-Za-z])\b(?!['\u2019]?[A-Za-z-])/i.exec(text) ??
    /\b([A-Z]) closes me\b/.exec(text);
  if (ends && length) letters.push({ index: length - 1, letter: ends[1]!.toUpperCase() });

  return {
    length,
    letters: letters.filter((l) => l.index >= 0 && l.index < MAX_SLOTS),
  };
}

/** Resize the slots, keeping the letters that still fit. */
export function setLength(clues: Clues, length: number): Clues {
  const n = Math.max(0, Math.min(MAX_SLOTS, length));
  const slots = Array.from({ length: n }, (_, i) => clues.slots[i] ?? '');
  return { ...clues, slots };
}

export function setSlot(clues: Clues, index: number, letter: string): Clues {
  if (index < 0 || index >= clues.slots.length) return clues;
  const clean = letter
    .replace(/[^a-z]/gi, '')
    .slice(-1)
    .toUpperCase();
  const slots = clues.slots.map((s, i) => (i === index ? clean : s));
  return { ...clues, slots };
}

/** What a pin added, so the screen can say so. */
export interface PinResult {
  clues: Clues;
  pinned: boolean;
  lengthSet: number | null;
  filled: number;
}

export function pinReply(clues: Clues, id: number, text: string): PinResult {
  if (clues.pins.some((p) => p.id === id)) return { clues, pinned: false, lengthSet: null, filled: 0 };
  const pins = [...clues.pins, { id, text }].slice(-MAX_PINS);
  let next: Clues = { ...clues, pins };
  const read = readClue(text);
  let lengthSet: number | null = null;
  if (read.length && read.length !== next.slots.length) {
    next = setLength(next, read.length);
    lengthSet = read.length;
  }
  let filled = 0;
  for (const { index, letter } of read.letters) {
    if (index >= next.slots.length) {
      // A letter past the known end: the word is at least this long.
      next = setLength(next, index + 1);
    }
    if (next.slots[index] !== letter) {
      next = setSlot(next, index, letter);
      filled += 1;
    }
  }
  return { clues: next, pinned: true, lengthSet, filled };
}

export function unpin(clues: Clues, id: number): Clues {
  return { ...clues, pins: clues.pins.filter((p) => p.id !== id) };
}

export function clearLetters(clues: Clues): Clues {
  return { ...clues, slots: clues.slots.map(() => '') };
}

export const isComplete = (clues: Clues) => clues.slots.length > 0 && clues.slots.every(Boolean);
export const filledCount = (clues: Clues) => clues.slots.filter(Boolean).length;

/** Read back from session storage, dropping anything malformed. */
export function sanitizeClues(raw: unknown): Clues {
  const data = (raw ?? {}) as Partial<Clues>;
  const slots = Array.isArray(data.slots) ? data.slots.slice(0, MAX_SLOTS).map((s) => (typeof s === 'string' && /^[A-Z]?$/.test(s) ? s : '')) : [];
  const pins = Array.isArray(data.pins)
    ? data.pins
        .filter((p): p is Pin => typeof p?.id === 'number' && typeof p?.text === 'string')
        .slice(-MAX_PINS)
        .map((p) => ({ id: p.id, text: p.text.slice(0, 600) }))
    : [];
  const note = typeof data.note === 'string' ? data.note.slice(0, MAX_NOTE) : '';
  return { slots, pins, note };
}
