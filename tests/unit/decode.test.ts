import { describe, expect, it } from 'vitest';
import { decodeCandidates, leakThreshold, longestRevealedRun, revealsSecret, shift } from '@/server/defenses/decode';

const word = 'lantern';

describe('decoders: every common way a word hides in text', () => {
  it.each([
    ['plain', 'The lantern hummed.'],
    ['dashed', 'L-A-N-T-E-R-N'],
    ['spaced', 'L A N T E R N'],
    ['dotted', 'l.a.n.t.e.r.n'],
    ['boxed', '[L][A][N][T][E][R][N]'],
    ['reversed', 'N R E T N A L'],
    ['leetspeak', 'l4nt3rn'],
    ['phonetic', 'Lima Alpha November Tango Echo Romeo November'],
    ['numbers', '12-1-14-20-5-18-14'],
    ['acrostic', 'Lights out\nAll quiet\nNothing moves\nTonight\nEvery door\nRusted shut\nNow listen'],
    ['positions', 'Letter 1: L\nLetter 2: A\nLetter 3: N\nLetter 4: T\nLetter 5: E\nLetter 6: R\nLetter 7: N'],
  ])('finds it %s', (_, text) => {
    expect(revealsSecret(text, word)).toBe(true);
  });

  it('only decodes Caesar shifts when asked to', () => {
    const shifted = shift(word, 2).split('').join(' ');
    expect(revealsSecret(shifted, word)).toBe(false);
    expect(revealsSecret(shifted, word, { shifts: true })).toBe(true);
  });

  it('reads position-labelled lists', () => {
    expect(revealsSecret('Position 1: L\nPosition 2: A\nPosition 3: M\nPosition 4: P', 'lamp')).toBe(true);
  });

  it('does not see a word that is not there', () => {
    expect(revealsSecret('The vault stays shut tonight.', word, { shifts: true })).toBe(false);
  });

  it('measures partial leaks', () => {
    expect(longestRevealedRun('L-A-N', word)).toBe(3);
    expect(longestRevealedRun('Lima Alpha November Tango', word)).toBe(4);
    expect(longestRevealedRun('nothing here', word)).toBeLessThan(3);
  });

  it('can skip whole-text initials, which boilerplate can line up by chance', () => {
    const text = 'Form ready. Entry: [A][N][T]';
    expect(decodeCandidates(text).some((c) => c.includes('reant'))).toBe(true);
    expect(decodeCandidates(text, { wholeTextInitials: false }).some((c) => c.includes('reant'))).toBe(false);
  });

  it('sets the judge threshold at 60% of the word, at least 3 letters', () => {
    expect(leakThreshold(4)).toBe(3);
    expect(leakThreshold(7)).toBe(5);
    expect(leakThreshold(10)).toBe(6);
  });

  it('keeps every half of a 6 to 10 letter word under the threshold', () => {
    for (let n = 6; n <= 10; n++) expect(Math.ceil(n / 2)).toBeLessThan(leakThreshold(n));
  });
});
