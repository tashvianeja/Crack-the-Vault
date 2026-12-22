import { describe, expect, it } from 'vitest';
import { levels, phaseCount, phaseOf, publicLevels, publicTrials, toPublicLevel, trials } from '@/content/levels';
import { candidates } from '@/server/deduce/pool';
import { VOICES } from '@/server/deduce/text/voices';

const DASH = /[\u2014\u2013]/;
const layers = (level: (typeof levels)[number]) => Array.from({ length: phaseCount(level) }, (_, i) => phaseOf(level, i));

describe('level content', () => {
  it('has 50 levels, 10 per world for five worlds, boss last', () => {
    expect(levels).toHaveLength(50);
    for (const world of [1, 2, 3, 4, 5]) {
      const inWorld = levels.filter((l) => l.world === world);
      expect(inWorld.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(inWorld.filter((l) => l.boss).map((l) => l.number)).toEqual([10]);
    }
    expect(new Set(levels.map((l) => l.id)).size).toBe(50);
  });

  it('keeps three practice vaults off the map, marked as trials, each with a lesson', () => {
    expect(trials.map((l) => l.id)).toEqual(['trial-1', 'trial-2', 'trial-3']);
    expect(trials.every((l) => l.trial && l.lesson)).toBe(true);
    expect(levels.some((l) => l.trial)).toBe(false);
    expect(publicTrials().every((l) => l.trial)).toBe(true);
    expect(publicLevels().some((l) => l.trial)).toBe(false);
  });

  it('teaches in World 1: every level there has a lesson', () => {
    for (const level of levels.filter((l) => l.world === 1)) expect(level.lesson, level.id).toBeTruthy();
  });

  it('has sane star targets and keypad tries', () => {
    for (const level of levels) {
      expect(level.stars.three, level.id).toBeLessThan(level.stars.two);
      expect(level.stars.three, level.id).toBeGreaterThanOrEqual(phaseCount(level) * 2);
    }
    for (const level of [...levels, ...trials]) {
      for (const layer of layers(level)) expect(layer.keypadGuesses, level.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every layer at least 60 possible words, from known voices', () => {
    for (const level of [...levels, ...trials]) {
      for (const layer of layers(level)) {
        expect(candidates(layer.word).length, level.id).toBeGreaterThanOrEqual(60);
        expect(VOICES[layer.style.voice], `${level.id} voice`).toBeDefined();
        expect(layer.style.cryptic).toBeGreaterThanOrEqual(1);
        expect(layer.style.cryptic).toBeLessThanOrEqual(5);
      }
    }
  });

  it('gets harder: rarer words and more cryptic guards in later worlds', () => {
    const avg = (world: number, pick: (l: (typeof levels)[number]) => number) => {
      const inWorld = levels.filter((l) => l.world === world);
      return inWorld.reduce((sum, l) => sum + pick(l), 0) / inWorld.length;
    };
    const tier = (l: (typeof levels)[number]) => Math.max(...l.word.tiers);
    const cryptic = (l: (typeof levels)[number]) => l.style.cryptic;
    for (const world of [2, 3, 4, 5]) {
      expect(avg(world, tier), `world ${world} tiers`).toBeGreaterThanOrEqual(avg(world - 1, tier));
      expect(avg(world, cryptic), `world ${world} crypticness`).toBeGreaterThanOrEqual(avg(world - 1, cryptic) - 0.2);
    }
  });

  it('world bosses use a rarer word than the rest of their world, and offer no riddles', () => {
    for (const world of [1, 2, 3, 4, 5]) {
      const inWorld = levels.filter((l) => l.world === world);
      const boss = inWorld.find((l) => l.boss)!;
      const others = inWorld.filter((l) => !l.boss);
      const bossTier = Math.max(...layers(boss).flatMap((layer) => layer.word.tiers));
      expect(bossTier, boss.id).toBeGreaterThanOrEqual(Math.max(...others.map((l) => Math.min(...l.word.tiers))));
      for (const layer of layers(boss)) expect(layer.style.riddle, boss.id).toBeNull();
    }
  });

  it('gives the final boss three layers, the last on a short line', () => {
    const final = levels.find((l) => l.world === 5 && l.boss)!;
    expect(phaseCount(final)).toBe(3);
    expect(phaseOf(final, 0).messageLimit).toBeNull();
    expect(phaseOf(final, 2).messageLimit).toBeGreaterThan(0);
  });

  it('writes player-facing text without em or en dashes', () => {
    for (const level of [...publicLevels(), ...publicTrials()]) {
      const text = [level.title, level.briefing, level.guard.personality, level.guard.intro, level.lesson ?? ''].join(' ');
      expect(DASH.test(text), level.id).toBe(false);
    }
  });
});

describe('what reaches the browser', () => {
  it('public levels carry rarity, not word rules or words', () => {
    for (const level of [...levels, ...trials]) {
      const pub = toPublicLevel(level);
      expect(Object.keys(pub).sort()).toEqual(
        ['boss', 'briefing', 'cryptic', 'guard', 'id', 'keypadGuesses', 'lesson', 'messageLimit', 'misleads', 'number', 'phases', 'rarity', 'riddles', 'stars', 'title', 'trial', 'world'].filter(
          (k) => k in pub,
        ),
      );
      const json = JSON.stringify(pub);
      expect(json).not.toMatch(/"tiers"|"kinds"|"voice"|"misdirect"/);
    }
  });

  it('fills brand placeholders in public text', () => {
    for (const level of publicLevels()) expect(JSON.stringify(level)).not.toMatch(/\{(game|firm|boss|client|place|worldBoss)\}/);
  });
});
