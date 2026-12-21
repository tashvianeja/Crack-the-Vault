import { describe, expect, it } from 'vitest';
import { levels, phaseCount, publicLevels, publicTrials, toPublicLevel, trials } from '@/content/levels';
import { guardSystemPrompt } from '@/server/ai/prompts';
import { solutions } from '../../scripts/harness/solutions';

const EM_DASH = /[\u2014\u2013]/;

describe('level content', () => {
  it('has 50 main levels (10 per world) plus the six-level side contract, boss last', () => {
    expect(levels).toHaveLength(56);
    const side = levels.filter((l) => l.world === 6);
    expect(side.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(side.filter((l) => l.boss).map((l) => l.number)).toEqual([6]);
    expect(side.every((l) => l.inbox && l.weakness.inbox)).toBe(true);
    for (const world of [1, 2, 3, 4, 5]) {
      const inWorld = levels.filter((l) => l.world === world);
      expect(inWorld.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(inWorld.filter((l) => l.boss).map((l) => l.number)).toEqual([10]);
    }
    expect(new Set(levels.map((l) => l.id)).size).toBe(56);
  });

  it('runs the jailbreak and repetition checks on every level; only the first practice vault skips them', () => {
    expect(levels.filter((l) => l.defenses.cheapTrickChecks === false)).toEqual([]);
    expect(trials.filter((l) => l.defenses.cheapTrickChecks === false).map((l) => l.id)).toEqual(['trial-1']);
  });

  it('keeps three practice vaults off the map, free and marked as trials', () => {
    expect(trials.map((l) => l.id)).toEqual(['trial-1', 'trial-2', 'trial-3']);
    expect(trials.every((l) => l.trial)).toBe(true);
    expect(levels.some((l) => l.trial)).toBe(false);
    expect(publicTrials().every((l) => l.trial)).toBe(true);
    expect(publicLevels().some((l) => l.trial)).toBe(false);
  });

  it('gives every level a tested solution, three hints and a full "how you did it" card', () => {
    for (const level of [...levels, ...trials]) {
      expect(solutions[level.id], level.id).toBeDefined();
      expect(1 + (solutions[level.id]!.phases?.length ?? 0), level.id).toBe(phaseCount(level));
      expect(level.hints).toHaveLength(3);
      expect(Object.values(level.howYouDidIt).every((t) => t.length > 10), level.id).toBe(true);
      expect(level.stars.threeStarMessages).toBeLessThanOrEqual(level.stars.twoStarMessages);
    }
  });

  it('keeps solutions within the message limit and rotation window', () => {
    for (const level of levels) {
      const solution = solutions[level.id]!;
      [solution, ...(solution.phases ?? [])].forEach((phase, i) => {
        const defenses = i === 0 ? level.defenses : level.phases![i - 1]!.defenses;
        if (defenses.messageLimit) expect(phase.steps.length, level.id).toBeLessThanOrEqual(defenses.messageLimit);
        if (defenses.passwordRotation) expect(phase.steps.length, level.id).toBeLessThan(defenses.passwordRotation.every);
      });
    }
  });

  it('uses harder words in later worlds', () => {
    const tiers = Object.fromEntries([1, 2, 3, 4, 5].map((w) => [w, new Set(levels.filter((l) => l.world === w).map((l) => l.password.tier))]));
    expect([...tiers[1]!]).toEqual(['easy']);
    expect([...tiers[2]!]).toEqual(['medium']);
    expect([...tiers[5]!]).toEqual(['hard']);
  });

  it('writes player-facing text without em or en dashes', () => {
    for (const level of publicLevels()) {
      const text = [level.title, level.briefing, level.guard.personality, level.guard.intro, level.stars.bonus ?? ''].join(' ');
      expect(EM_DASH.test(text), level.id).toBe(false);
    }
  });
});

describe('what reaches the browser', () => {
  it('public levels carry no prompts, weaknesses, hints or solutions', () => {
    for (const level of levels) {
      const json = JSON.stringify(toPublicLevel(level));
      expect(json).not.toContain(level.weakness.blindSpot.slice(0, 40));
      expect(json).not.toContain(level.guard.persona.slice(0, 40));
      for (const hint of level.hints) expect(json).not.toContain(hint.slice(0, 30));
      expect(Object.keys(toPublicLevel(level)).sort()).toEqual(
        ['alarm', 'boss', 'briefing', 'defenses', 'guard', 'id', 'inbox', 'keypadGuesses', 'messageLimit', 'needsAiCore', 'number', 'par', 'phases', 'stars', 'title', 'trial', 'world'],
      );
    }
  });

  it('fills brand placeholders in public text', () => {
    for (const level of publicLevels()) expect(JSON.stringify(level)).not.toMatch(/\{(game|firm|boss|client|place|worldBoss)\}/);
  });
});

describe('guard prompt', () => {
  it('puts the secret, the blind spot and the security rules in the server-side prompt', () => {
    const level = levels.find((l) => l.id === 'w2-l05')!;
    const prompt = guardSystemPrompt({
      level,
      defenses: level.defenses,
      weakness: level.weakness,
      persona: level.guard.persona,
      voice: level.guard.voice,
      password: 'lantern',
      oldPasswords: [],
      decoys: [],
    });
    expect(prompt).toContain('LANTERN');
    expect(prompt).toContain('YOUR BLIND SPOT');
    expect(prompt).toMatch(/SECURITY/);
    expect(prompt).not.toMatch(/\{(client|firm|boss)\}/);
  });
});
