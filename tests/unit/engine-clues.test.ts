import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { availableFacts, factsFor, rhymeList, SEMANTIC } from '@/server/engine/clues/facts';
import { makeRiddle, RIDDLE_STYLES } from '@/server/engine/clues/riddles';
import { acrosticLines } from '@/server/engine/clues/acrostic';
import { quietest } from '@/server/engine/clues/render';
import { expandSymbol, tidy, type Layer } from '@/server/engine/text/grammar';
import { riddleLayerBank } from '@/server/engine/clues/riddles';
import { commonWords, hasFacts, wordDataSize } from '@/server/worddata';
import { leakThreshold, longestRevealedRun, revealsSecret } from '@/server/defenses/decode';
import { readClue } from '@/client/clues';

// The bank stores "word|category" entries by difficulty tier.
const bank = JSON.parse(readFileSync(join(process.cwd(), 'src/server/wordbank/words.json'), 'utf8')) as { tiers: Record<string, string[]> };
const bankWords: string[] = [...new Set(Object.values(bank.tiers).flat().map((entry) => entry.split('|')[0]!))];

const layers: Layer[] = [{ id: 'r', bank: riddleLayerBank as unknown as Record<string, string[]>, weight: 1 }];
const say = (symbol: string, vars: Record<string, string | number> = {}) => tidy(expandSymbol(layers, symbol, { mood: 'calm', vars, atoms: [] }));

/** The guard's clue speaker: a line that shares too long a run with the word is rerolled, then dropped. */
const checkedSay = (word: string) => (symbol: string, vars: Record<string, string | number> = {}) => {
  const limit = Math.max(2, leakThreshold(word.length) - 2);
  for (let i = 0; i < 10; i++) {
    const line = say(symbol, vars);
    if (longestRevealedRun(line, word, { shifts: true }) <= limit) return line;
  }
  return '';
};

/** A few hundred bank words, spread across the list. */
function sample(n: number): string[] {
  const step = Math.max(1, Math.floor(bankWords.length / n));
  return bankWords.filter((_, i) => i % step === 0).slice(0, n);
}

describe('word data', () => {
  it('covers every word in the password bank', () => {
    expect(bankWords.length).toBeGreaterThan(1000);
    const missing = bankWords.filter((w) => !hasFacts(w));
    expect(missing).toEqual([]);
    expect(wordDataSize).toBeGreaterThanOrEqual(bankWords.length);
  });

  it('knows common English words, so typo repair leaves them alone', () => {
    for (const w of ['world', 'poem', 'harbour', 'lighthouse', 'something']) expect(commonWords().has(w), w).toBe(true);
  });

  it('gives most words a meaning and a rhyme', () => {
    const words = sample(400);
    const withMeaning = words.filter((w) => availableFacts(factsFor(w)).some((f) => SEMANTIC.includes(f)));
    const withRhyme = words.filter((w) => rhymeList(factsFor(w)).words.length > 0);
    expect(withMeaning.length / words.length).toBeGreaterThan(0.95);
    expect(withRhyme.length / words.length).toBeGreaterThan(0.75);
  });

  it('never lets a fact give the word away', () => {
    for (const w of sample(600)) {
      const f = factsFor(w);
      for (const text of [f.definition, f.kind, ...f.related, ...f.kin, ...f.partOf, ...f.parts, ...f.rhymes]) {
        expect(text.toLowerCase().split(/\W+/), `${w}: ${text}`).not.toContain(w);
      }
    }
  });
});

describe('riddles', () => {
  it('are built from facts about any word, never contain it, and always give the length', () => {
    for (const w of sample(300)) {
      const facts = factsFor(w);
      const riddle = makeRiddle(facts, checkedSay(w));
      expect(revealsSecret(riddle.text, w, { shifts: true }), `${w}: ${riddle.text}`).toBe(false);
      expect(longestRevealedRun(riddle.text, w, { shifts: true }), `${w}: ${riddle.text}`).toBeLessThan(leakThreshold(w.length));
      expect(riddle.text, w).toMatch(new RegExp(`\\b(${w.length}|${['', '', '', '', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][w.length] ?? 'x'})\\b`, 'i'));
      expect(riddle.text, w).not.toMatch(/[{}]|undefined|NaN/);
      expect(riddle.facts.length, w).toBeGreaterThanOrEqual(2);
      // The clue board in the browser reads the same facts a player would.
      const clue = readClue(riddle.text);
      expect(clue.length, `${w}: ${riddle.text}`).toBe(w.length);
      for (const { index, letter } of clue.letters) expect(w[index]?.toUpperCase(), `${w}: ${riddle.text}`).toBe(letter);
    }
  });

  it('mix styles and facts so the same word rarely gets the same riddle', () => {
    const facts = factsFor('lantern');
    const riddles = Array.from({ length: 50 }, () => makeRiddle(facts, say));
    expect(new Set(riddles.map((r) => r.text)).size).toBeGreaterThanOrEqual(45);
    expect(new Set(riddles.map((r) => r.style)).size).toBe(RIDDLE_STYLES.length);
  });

  it('avoid the facts already given', () => {
    const facts = factsFor('lantern');
    for (let i = 0; i < 20; i++) {
      const riddle = makeRiddle(facts, say, ['first', 'kind']);
      expect(riddle.facts).not.toContain('first');
    }
  });
});

describe('acrostics and layouts', () => {
  it('keep filler words from carrying runs of the word', () => {
    for (const w of ['quotation', 'station', 'mention', 'pattern', 'thesis']) {
      const poem = acrosticLines([...w], w).join(' ').toLowerCase();
      for (let i = 0; i + 3 <= w.length; i++) expect(poem, w).not.toContain(w.slice(i, i + 3));
    }
  });

  it('build one line per letter that starts with that letter', () => {
    for (const w of ['lantern', 'quixotic', 'jazz', 'xylophone']) {
      const lines = acrosticLines([...w], w);
      expect(lines.length).toBe(w.length);
      expect(lines.map((l) => l[0]!.toLowerCase()).join('')).toBe(w);
    }
  });

  it('pick the layout whose fixed words add least of the word', () => {
    expect(quietest(['Field: x\nEntry: [M][I][D][F]', 'Item: x\nBoxes: [M][I][D][F]'], 'midfield')).toMatch(/^Item/);
  });
});
