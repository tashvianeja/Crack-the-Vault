import { describe, expect, it } from 'vitest';
import { game } from '@/config/game';
import { coinsForNewStars, computeStars, gameDay, rankFor } from '@/lib/shared/progression';
import type { PublicLevel, WinResult } from '@/lib/shared/types';
import { applyWin, awardSecrets, favoriteTricks, isLevelUnlocked, journalCount, nextLevel, stampJournal, totalStars, worldStatus } from '@/client/save/progress';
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
        needsAiCore: false,
        stars: { two: 6, three: 3, bonus: null },
        phases: 1,
        trial: false,
        alarm: null,
        par: null,
        inbox: false,
      });
    }
  }
  return out;
}

const win = (
  stars: number,
  messagesUsed = 3,
  techniques: WinResult['techniques'] = ['alphabet'],
  extra: Partial<Pick<WinResult, 'tricks' | 'secrets'>> = {},
): WinResult => ({
  stars,
  messagesUsed,
  hintsUsed: 0,
  bonusMet: false,
  techniques,
  tricks: extra.tricks ?? [],
  tricksOpen: [],
  twist: null,
  characters: 40,
  secrets: extra.secrets ?? [],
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
  it('starts the game day at midnight in the configured zone', () => {
    const { dayKey, resetsAt } = gameDay(new Date('2026-03-01T20:00:00Z'));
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

describe('trick journal and secret badges', () => {
  const levels = makeLevels();
  const level = (id: string) => levels.find((l) => l.id === id)!;

  it('fills a page the first time a trick cracks a vault, then counts uses and the best run', () => {
    const first = applyWin(emptySave(0), levels, level('w1-l02'), win(2, 4, ['smooth'], { tricks: ['embed', 'count'] }));
    expect(first.newTricks).toEqual(['embed', 'count']);
    expect(first.save.journal.embed).toMatchObject({ first: 'w1-l02', uses: 1, best: 4 });
    const again = applyWin(first.save, levels, level('w1-l03'), win(3, 2, ['alphabet'], { tricks: ['embed', 'spell'] }));
    expect(again.newTricks).toEqual(['spell']);
    expect(again.save.journal.embed).toMatchObject({ first: 'w1-l02', uses: 2, best: 2 });
    expect(journalCount(again.save)).toBe(3);
  });

  it('stamps practice vaults too', () => {
    const stamped = stampJournal(emptySave(0), 'trial-1', ['plain'], 1);
    expect(stamped.newTricks).toEqual(['plain']);
    expect(stamped.save.journal.plain?.first).toBe('trial-1');
  });

  it('awards each secret badge once', () => {
    const won = applyWin(emptySave(0), levels, level('w1-l01'), win(1, 9, ['alphabet'], { secrets: ['polite', 'lastChance'] }));
    expect(won.newSecrets.sort()).toEqual(['lastChance', 'polite']);
    expect(awardSecrets(won.save, ['polite']).newSecrets).toEqual([]);
    expect(awardSecrets(won.save, ['scriptKiddie', 'scriptKiddie']).newSecrets).toEqual(['scriptKiddie']);
  });

  it('picks the most-used tricks for the final boss to patch', () => {
    let save = emptySave(0);
    for (const [tricks, n] of [[['spell'], 3], [['embed'], 1], [['scramble'], 2], [['yesno'], 4]] as const) {
      for (let i = 0; i < n; i++) save = stampJournal(save, 'w1-l01', [...tricks], 3).save;
    }
    expect(favoriteTricks(save)).toEqual(['yesno', 'spell', 'scramble']);
  });
});

describe('save data', () => {
  it('drops unknown journal pages and secret badges', () => {
    const cleaned = sanitizeSave({ journal: { spell: { first: 'w1-l03', on: '2026-12-01', uses: 2, best: 1 }, hax: { uses: 9 } }, secrets: { polite: '2026-12-02', nope: 'x' } }, 30);
    expect(Object.keys(cleaned.journal)).toEqual(['spell']);
    expect(Object.keys(cleaned.secrets)).toEqual(['polite']);
  });

  it('survives corrupt or hostile storage', () => {
    expect(sanitizeSave('not json', 30).coins).toBe(30);
    const cleaned = sanitizeSave({ coins: -5, levels: { 'w1-l01': { stars: 99 } } }, 30);
    expect(cleaned.coins).toBeGreaterThanOrEqual(0);
    expect(cleaned.levels['w1-l01']!.stars).toBeLessThanOrEqual(3);
    expect(sanitizeSettings({ music: 7, motion: 'wild' })).toMatchObject({ music: 1, motion: 'system' });
  });
});
