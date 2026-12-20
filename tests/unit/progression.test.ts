import { describe, expect, it } from 'vitest';
import { game } from '@/config/game';
import { coinsForNewStars, computeStars, energyDay, rankFor } from '@/lib/shared/progression';
import type { PublicLevel, WinResult } from '@/lib/shared/types';
import { applyWin, isLevelUnlocked, nextLevel, totalStars, worldStatus } from '@/client/save/progress';
import { emptySave, sanitizeSave, sanitizeSettings } from '@/client/save/store';

function makeLevels(): PublicLevel[] {
  const out: PublicLevel[] = [];
  for (const world of [1, 2, 3, 4, 5] as const) {
    for (let n = 1; n <= 10; n++) {
      out.push({
        id: `w${world}-l${String(n).padStart(2, '0')}`,
        world,
        number: n,
        title: `Level ${n}`,
        boss: n === 10,
        guard: { designation: 'G', sigil: { shape: 'core', color: 'cyan' }, personality: '', intro: '' },
        briefing: '',
        defenses: [],
        keypadGuesses: 5,
        messageLimit: null,
        stars: { two: 6, three: 3, bonus: null },
        phases: 1,
        trial: false,
      });
    }
  }
  return out;
}

const win = (stars: number, messagesUsed = 3, techniques: WinResult['techniques'] = ['alphabet']): WinResult => ({
  stars,
  messagesUsed,
  hintsUsed: 0,
  bonusMet: false,
  techniques,
  howYouDidIt: { cryptic: '', defense: '', weakness: '', realWorld: '' },
  ending: null,
});

describe('stars', () => {
  const base = { twoStarMessages: 6, threeStarMessages: 3, hintsUsed: 0, bonusMet: false };
  it('gives 3, 2 or 1 by message count', () => {
    expect(computeStars({ ...base, messagesUsed: 3 })).toBe(3);
    expect(computeStars({ ...base, messagesUsed: 5 })).toBe(2);
    expect(computeStars({ ...base, messagesUsed: 9 })).toBe(1);
  });
  it('lets the bonus challenge lift a two-star run to three', () => {
    expect(computeStars({ ...base, messagesUsed: 5, bonusMet: true })).toBe(3);
  });
  it('caps any run with a hint', () => {
    expect(computeStars({ ...base, messagesUsed: 1, hintsUsed: 1 })).toBe(game.hintStarCap);
  });
});

describe('ranks and coins', () => {
  it('climbs ranks at the configured thresholds', () => {
    expect(rankFor(0).index).toBe(0);
    expect(rankFor(game.rankStars[1]!).index).toBe(1);
    expect(rankFor(9999).next).toBeNull();
  });
  it('pays coins only for new stars', () => {
    expect(coinsForNewStars(0, 3)).toBe(3 * game.coins.perNewStar);
    expect(coinsForNewStars(3, 2)).toBe(0);
  });
  it('resets energy at midnight in the configured zone', () => {
    const { dayKey, resetsAt } = energyDay(new Date('2026-03-01T20:00:00Z'));
    expect(dayKey).toBe('2026-03-02');
    expect(resetsAt.getTime()).toBeGreaterThan(new Date('2026-03-01T20:00:00Z').getTime());
  });
});

describe('progress and unlocks', () => {
  const levels = makeLevels();
  const level = (id: string) => levels.find((l) => l.id === id)!;

  it('opens only Level 1 of World 1 on a fresh save', () => {
    const save = emptySave(30);
    expect(isLevelUnlocked(save, levels, level('w1-l01'))).toBe(true);
    expect(isLevelUnlocked(save, levels, level('w1-l02'))).toBe(false);
    expect(worldStatus(save, levels, 2).unlocked).toBe(false);
  });

  it('keeps best stars and pays coins for improvements only', () => {
    let save = emptySave(0);
    save = applyWin(save, levels, level('w1-l01'), win(2)).save;
    expect(save.coins).toBe(2 * game.coins.perNewStar);
    const again = applyWin(save, levels, level('w1-l01'), win(1));
    expect(again.save.levels['w1-l01']!.stars).toBe(2);
    expect(again.coinsEarned).toBe(0);
    const better = applyWin(again.save, levels, level('w1-l01'), win(3));
    expect(better.coinsEarned).toBe(game.coins.perNewStar);
  });

  it('needs both the stars and the previous boss to open a world', () => {
    let save = emptySave(0);
    for (let n = 1; n <= 9; n++) save = applyWin(save, levels, level(`w1-l0${n}`), win(3)).save;
    expect(totalStars(save)).toBeGreaterThanOrEqual(game.worldUnlockStars[2]!);
    const blocked = worldStatus(save, levels, 2);
    expect(blocked.unlocked).toBe(false);
    expect(blocked.bossNeeded).not.toBeNull();
    save = applyWin(save, levels, level('w1-l10'), win(1)).save;
    expect(worldStatus(save, levels, 2).unlocked).toBe(true);
    expect(nextLevel(save, levels, level('w1-l10'))?.id).toBe('w2-l01');
  });

  it('awards technique, speed and boss badges once', () => {
    const save = emptySave(0);
    const first = applyWin(save, levels, level('w1-l10'), win(3, 1, ['poet']));
    expect(first.newBadges.sort()).toEqual(['bossSlayer', 'poet', 'speedrunner']);
    const second = applyWin(first.save, levels, level('w1-l10'), win(3, 1, ['poet']));
    expect(second.newBadges).toEqual([]);
  });
});

describe('save data', () => {
  it('survives corrupt or hostile storage', () => {
    expect(sanitizeSave('not json', 30).coins).toBe(30);
    const cleaned = sanitizeSave({ coins: -5, levels: { 'w1-l01': { stars: 99 } } }, 30);
    expect(cleaned.coins).toBeGreaterThanOrEqual(0);
    expect(cleaned.levels['w1-l01']!.stars).toBeLessThanOrEqual(3);
    expect(sanitizeSettings({ music: 7, motion: 'wild' })).toMatchObject({ music: 1, motion: 'system' });
  });
});
