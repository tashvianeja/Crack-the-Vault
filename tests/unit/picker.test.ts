import { describe, expect, it } from 'vitest';
import { NATO } from '@/server/defenses/decode';
import { pickWord, pickWords, stem, stemsOf, tierSize, wordBankSize } from '@/server/wordbank/picker';

describe('word bank', () => {
  it('holds over 10,000 words, thousands per tier', () => {
    expect(wordBankSize).toBeGreaterThan(10_000);
    for (const tier of ['easy', 'medium', 'hard'] as const) expect(tierSize(tier)).toBeGreaterThan(2_000);
  });

  it('picks words of the right length for each tier', () => {
    const ranges = { easy: [4, 6], medium: [6, 8], hard: [7, 10] } as const;
    for (const tier of ['easy', 'medium', 'hard'] as const) {
      for (let i = 0; i < 200; i++) {
        const word = pickWord({ tier });
        expect(word).toMatch(/^[a-z]+$/);
        expect(word.length).toBeGreaterThanOrEqual(ranges[tier][0]);
        expect(word.length).toBeLessThanOrEqual(ranges[tier][1]);
      }
    }
  });

  it('never picks a phonetic-alphabet word', () => {
    const nato = new Set(Object.keys(NATO));
    const hits = Array.from({ length: 2000 }, () => pickWord({ tier: 'hard' })).filter((w) => nato.has(w));
    expect(hits).toEqual([]);
    // About 7s alone; a full parallel run on a laptop can take several times that.
  }, 60_000);

  it('respects a minimum length', () => {
    const short = Array.from({ length: 500 }, () => pickWord({ tier: 'medium', minLength: 6 })).filter((w) => w.length < 6);
    expect(short).toEqual([]);
  });

  it('respects recent words, taken words and excluded stems', () => {
    const recent = new Set(pickWords(50, { tier: 'easy' }));
    const excluded = stemsOf('coffee latte espresso');
    for (let i = 0; i < 300; i++) {
      const word = pickWord({ tier: 'easy', recent, excludeStems: excluded });
      expect(recent.has(word)).toBe(false);
      expect(excluded.has(stem(word))).toBe(false);
    }
  });

  it('gives distinct words with distinct stems in one attempt', () => {
    const words = pickWords(8, { tier: 'medium' });
    expect(new Set(words.map(stem)).size).toBe(8);
  });

  it('is not predictable: 100 picks give many different words', () => {
    const picks = new Set(Array.from({ length: 100 }, () => pickWord({ tier: 'medium' })));
    expect(picks.size).toBeGreaterThan(90);
  });
});
