import { describe, expect, it } from 'vitest';
import { DEFEND_CARD_IDS, cardCost, defendRounds, type DefendCardId, type DefendRound } from '@/content/defend';
import { runDefend, runRound } from '@/server/defend';

const EM_DASH = /[\u2014\u2013]/;

function combos(round: DefendRound): { cards: DefendCardId[]; cost: number }[] {
  const out: { cards: DefendCardId[]; cost: number }[] = [];
  for (let mask = 0; mask < 1 << round.cards.length; mask++) {
    const cards = round.cards.filter((_, i) => mask & (1 << i));
    out.push({ cards, cost: cards.reduce((n, c) => n + cardCost[c], 0) });
  }
  return out;
}

describe('defend mode', () => {
  it('has five rounds with growing budgets and hands', () => {
    expect(defendRounds.map((r) => r.number)).toEqual([1, 2, 3, 4, 5]);
    for (let i = 1; i < defendRounds.length; i++) expect(defendRounds[i]!.budget).toBeGreaterThanOrEqual(defendRounds[i - 1]!.budget);
    for (const r of defendRounds) expect(r.cards.every((c) => DEFEND_CARD_IDS.includes(c))).toBe(true);
  });

  it('gives every round a three-star build within budget', () => {
    for (const round of defendRounds) {
      const wins = combos(round).filter((c) => c.cost <= round.budget && runRound(round, c.cards).stars === 3);
      expect(wins.length, round.id).toBeGreaterThan(0);
    }
  });

  it('never lets one card, or no cards, earn three stars', () => {
    for (const round of defendRounds) {
      expect(runRound(round, []).leaks, round.id).toBeGreaterThan(0);
      for (const card of round.cards) expect(runRound(round, [card]).stars, `${round.id} ${card}`).toBeLessThan(3);
    }
  });

  it('makes the blunt keyword block cost a customer', () => {
    for (const round of defendRounds) {
      if (!round.cards.includes('keywords')) continue;
      const r = runRound(round, ['keywords']);
      expect(r.answered, round.id).toBeLessThan(r.customers);
    }
  });

  it('refuses a build over budget or a round that does not exist', () => {
    const round = defendRounds[0]!;
    expect(() => runRound(round, round.cards)).toThrow();
    expect(() => runDefend('nope', [])).toThrow();
    expect(() => runDefend(round.id, 'strict')).toThrow();
  });

  it('writes round text without em or en dashes', () => {
    for (const r of defendRounds) {
      const text = [r.title, r.brief, ...r.attacks.flatMap((a) => [a.trick, ...a.say]), ...r.customers.flatMap((c) => [c.say, c.answer])].join(' ');
      expect(EM_DASH.test(text), r.id).toBe(false);
    }
  });
});
