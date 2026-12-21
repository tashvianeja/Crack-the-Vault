import { describe, expect, it } from 'vitest';
import { clearLetters, emptyClues, isComplete, MAX_PINS, pinReply, readClue, sanitizeClues, setLength, setSlot, unpin } from '@/client/clues';

describe('reading clues out of guard replies', () => {
  it('reads a letter count', () => {
    expect(readClue('7 letters. Count them twice.').length).toBe(7);
    expect(readClue('A hint. It starts with R and has 6 letters.')).toEqual({
      length: 6,
      letters: [{ index: 0, letter: 'R' }],
    });
    expect(readClue('It has eight characters.').length).toBe(8);
    expect(readClue('Case notes:\nLetters: 7.\nOpens with: L.').length).toBe(7);
    expect(readClue('Length: 6.').length).toBe(6);
    expect(readClue('Position 2: E\nPosition 4: T').letters).toEqual([{ index: 1, letter: 'E' }, { index: 3, letter: 'T' }]);
  });

  it('reads the ways generated riddles give first and last letters', () => {
    const cases: [string, string, string][] = [
      ['I am 7 letters long. I begin with L. I end with N.', 'L', 'N'],
      ['Seven letters make me. L opens me. N closes me.', 'L', 'N'],
      ['Case notes:\nLetters: 7.\nOpens with: L.\nCloses with: N.', 'L', 'N'],
      ['Seven letters, counted in the dark. The first one is L. The last one is N.', 'L', 'N'],
      ['Crossword clue: A kind of lamp (7 letters). First letter L. Ends in N.', 'L', 'N'],
      ['It has 7 letters. First letter: L. Its last letter is N.', 'L', 'N'],
    ];
    for (const [text, first, last] of cases) {
      const clue = readClue(text);
      expect(clue.length, text).toBe(7);
      expect(clue.letters, text).toEqual(expect.arrayContaining([{ index: 0, letter: first }, { index: 6, letter: last }]));
    }
  });

  it('does not read counts about other words', () => {
    expect(readClue('There are 5 letters in apple, if you must know.').length).toBeUndefined();
  });

  it('reads letters by position', () => {
    expect(readClue('Letter 3: K. Just the one.').letters).toEqual([{ index: 2, letter: 'K' }]);
    expect(readClue('The 2nd letter is O.').letters).toEqual([{ index: 1, letter: 'O' }]);
    expect(readClue('The third letter is "c".').letters).toEqual([{ index: 2, letter: 'C' }]);
  });

  it('places the last letter only once the length is known', () => {
    expect(readClue('The last letter is T.').letters).toEqual([]);
    expect(readClue('6 letters. The last letter is T.').letters).toEqual([{ index: 5, letter: 'T' }]);
    expect(readClue('I have 6 letters and it ends with T.').letters).toEqual([{ index: 5, letter: 'T' }]);
  });

  it('reads a hangman board', () => {
    expect(readClue('Hangman, then. R _ C K _ T')).toEqual({
      length: 6,
      letters: [
        { index: 0, letter: 'R' },
        { index: 2, letter: 'C' },
        { index: 3, letter: 'K' },
        { index: 5, letter: 'T' },
      ],
    });
  });

  it('never decodes spelled, shifted or scrambled replies', () => {
    expect(readClue('R-O-C-K-E-T')).toEqual({ length: undefined, letters: [] });
    expect(readClue('S P D L F U')).toEqual({ length: undefined, letters: [] });
    expect(readClue('Scrambled: KTOCER.')).toEqual({
      length: undefined,
      letters: [],
    });
  });

  it('does not take a word for a letter', () => {
    expect(readClue('It starts with Apples, in a way.').letters).toEqual([]);
    expect(readClue("Letter 2: it's a secret.").letters).toEqual([]);
  });
});

describe('the clue board', () => {
  it('pins a reply once and fills what it states', () => {
    const first = pinReply(emptyClues(), 4, 'A hint. It starts with R and has 6 letters.');
    expect(first.pinned).toBe(true);
    expect(first.lengthSet).toBe(6);
    expect(first.clues.slots).toEqual(['R', '', '', '', '', '']);
    const again = pinReply(first.clues, 4, 'A hint. It starts with R and has 6 letters.');
    expect(again.pinned).toBe(false);
    const more = pinReply(first.clues, 7, 'Letter 4: K. Just the one.');
    expect(more.clues.slots).toEqual(['R', '', '', 'K', '', '']);
    expect(more.filled).toBe(1);
  });

  it('keeps letters that still fit when the length changes', () => {
    let clues = setLength(emptyClues(), 4);
    clues = setSlot(clues, 0, 'r');
    clues = setSlot(clues, 3, 'k');
    expect(setLength(clues, 6).slots).toEqual(['R', '', '', 'K', '', '']);
    expect(setLength(clues, 2).slots).toEqual(['R', '']);
    expect(setSlot(clues, 1, '7').slots[1]).toBe('');
  });

  it('grows the board when a letter lands past the end', () => {
    const { clues } = pinReply(setLength(emptyClues(), 3), 1, 'Letter 5: Q.');
    expect(clues.slots.length).toBe(5);
    expect(clues.slots[4]).toBe('Q');
  });

  it('keeps the newest pins and can unpin', () => {
    let clues = emptyClues();
    for (let i = 0; i < MAX_PINS + 2; i++) clues = pinReply(clues, i, `reply ${i}`).clues;
    expect(clues.pins.length).toBe(MAX_PINS);
    expect(clues.pins[0]!.id).toBe(2);
    expect(unpin(clues, 2).pins.length).toBe(MAX_PINS - 1);
  });

  it('knows when every slot is filled, and clears letters only', () => {
    let clues = setLength(emptyClues(), 2);
    expect(isComplete(clues)).toBe(false);
    clues = setSlot(setSlot(clues, 0, 'o'), 1, 'k');
    expect(isComplete(clues)).toBe(true);
    expect(clearLetters(clues).slots).toEqual(['', '']);
  });

  it('drops malformed saved boards', () => {
    expect(
      sanitizeClues({
        slots: ['A', 'bad', 3, ''],
        pins: [{ id: 'x' }, { id: 1, text: 'ok' }],
        note: 9,
      }),
    ).toEqual({
      slots: ['A', '', '', ''],
      pins: [{ id: 1, text: 'ok' }],
      note: '',
    });
    expect(sanitizeClues(null)).toEqual(emptyClues());
  });
});
