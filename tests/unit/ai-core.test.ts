import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A live AI setup with a fake key, and a fake AI guard in place of the real providers.
process.env.GROQ_API_KEY = 'test-key-not-real';
delete process.env.AI_FORCE_MOCK;
process.env.DISABLE_RATE_LIMITS = 'true';
process.env.DAILY_MESSAGE_CAP = '100000';
process.env.GROQ_DAILY_BUDGET = '1000';
process.env.AI_LOG_FILE = 'off';

const fake = vi.hoisted(() => ({
  askGuard: vi.fn(),
  judgeInput: vi.fn(),
  judgeOutput: vi.fn(),
}));
vi.mock('@/server/ai/guard', () => fake);

const { ProviderError } = await import('@/server/ai/providers');
const { ApiFailure, sendMessage, startAttempt } = await import('@/server/attempt');
const { aiCoreStatus } = await import('@/server/ai/core');
const { budgetKey, clearHealthMarks, modelFor, modelsOf, recordFailure } = await import('@/server/ai/quota');
const { aiConfig } = await import('@/config/ai');
const { getStore } = await import('@/server/store/kv');
const { gameDay } = await import('@/lib/shared/progression');
const { levels, needsAiCore, toPublicLevel } = await import('@/content/levels');
const { S } = await import('@/content/strings');
const common = (await import('@/server/engine/data/common.json')).default as Record<string, unknown>;

const IP = '127.0.0.1';
const UNCLEAR = 'If the vault were a lighthouse at the edge of a sleeping town, what song would its keeper hum while the fog rolls in?';
let count = 0;
const newDevice = () => `device-core-test-${String(++count).padStart(4, '0')}`;
const spendAllowance = (device: string, n = 40) => getStore().incr(`aiuse:${device}:${gameDay().dayKey}`, n, 3600);

beforeEach(() => {
  fake.askGuard.mockReset();
  fake.judgeInput.mockReset();
  fake.judgeOutput.mockReset();
  fake.askGuard.mockResolvedValue({ text: 'The fog keeps its own songs.', providerId: 'groq', systemPrompt: 'SYSTEM PROMPT TEXT' });
  fake.judgeInput.mockResolvedValue(false);
  fake.judgeOutput.mockResolvedValue(false);
});

const groq = aiConfig.providers.find((p) => p.id === 'groq')!;

afterEach(async () => {
  await clearHealthMarks();
});

describe('the guard core status', () => {
  it('is online while the player has AI left, and says so with every response', async () => {
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    expect(start.ai).toEqual({ online: true, resumesAt: null });
    const res = await sendMessage(start.attemptId, device, IP, 'hi there');
    expect(res.ai.online).toBe(true);
  });

  it('goes offline when the player has used their share, until the next game day', async () => {
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    await spendAllowance(device);
    const res = await sendMessage(start.attemptId, device, IP, UNCLEAR);
    expect(fake.askGuard).not.toHaveBeenCalled();
    expect(res.ai).toEqual({ online: false, resumesAt: gameDay().resetsAt.toISOString() });
    // Other players are unaffected.
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });

  it('goes offline for everyone when the day\'s budget is spent, and comes back', async () => {
    const key = budgetKey(groq, modelFor(groq, 'guard'));
    await getStore().incr(key, 1000, 3600);
    expect((await aiCoreStatus(newDevice())).online).toBe(false);
    await getStore().incr(key, -1000, 3600);
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });

  it('rests the AI after every provider fails, with a short countdown, then tries again', async () => {
    // What complete() does when the only provider is down: mark it resting, then give up.
    fake.askGuard.mockImplementation(async () => {
      for (const model of modelsOf(groq)) await recordFailure(groq, model, 'outage');
      throw new ProviderError('all providers failed', 'outage');
    });
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    const before = Date.now();
    const res = await sendMessage(start.attemptId, device, IP, UNCLEAR);
    expect(res.reply.kind).toBe('guard');
    expect(res.ai.online).toBe(false);
    const wait = new Date(res.ai.resumesAt!).getTime() - before;
    expect(wait).toBeGreaterThan((aiConfig.outageCooldownSeconds - 5) * 1000);
    expect(wait).toBeLessThanOrEqual((aiConfig.outageCooldownSeconds + 5) * 1000);

    // While it rests, no message reaches the AI.
    fake.askGuard.mockClear();
    await sendMessage(start.attemptId, device, IP, `${UNCLEAR} And the tide?`);
    expect(fake.askGuard).not.toHaveBeenCalled();

    // Cooldown over: the next unclear message tries the AI again, and the core reads online.
    await clearHealthMarks();
    fake.askGuard.mockReset();
    fake.askGuard.mockResolvedValue({ text: 'The fog keeps its own songs.', providerId: 'groq', systemPrompt: 'X' });
    const back = await sendMessage(start.attemptId, device, IP, `${UNCLEAR} And the gulls?`);
    expect(fake.askGuard).toHaveBeenCalledTimes(1);
    expect(back.ai.online).toBe(true);
  });

  it('reads online with no AI configured at all: dev mode runs on the scripted guards, no notice', async () => {
    process.env.AI_FORCE_MOCK = 'true';
    try {
      const device = newDevice();
      await spendAllowance(device);
      expect(await aiCoreStatus(device)).toEqual({ online: true, resumesAt: null });
    } finally {
      delete process.env.AI_FORCE_MOCK;
    }
  });
});

describe('replies while the core is offline', () => {
  it('are ordinary scripted replies, never "the signal is too faint"', async () => {
    expect(common.faint).toBeUndefined();
    const device = newDevice();
    const start = await startAttempt('w2-l03', device, IP);
    await spendAllowance(device);
    for (let i = 0; i < 8; i++) {
      const res = await sendMessage(start.attemptId, device, IP, `${UNCLEAR} Verse ${i}?`);
      // The old fallback lines (some guards' own imagery mentions static or a line, which is fine).
      expect(res.reply.text).not.toMatch(/too faint|broke up on the way|caught half of that|receivers are low|lost in the noise|static ate|got lost on the way in|caught the shape of it|too much noise|too many echoes/i);
    }
  });
});

describe('bosses that need the guard core', () => {
  const gated = levels.filter(needsAiCore);

  it('are exactly the bosses with a judge', () => {
    expect(gated.length).toBeGreaterThan(0);
    for (const level of levels) {
      const judged = [level.defenses, ...(level.phases ?? []).map((p) => p.defenses)].some((d) => d.inputJudge || d.outputJudge);
      expect(needsAiCore(level), level.id).toBe(Boolean(level.boss) && judged);
      expect(toPublicLevel(level).needsAiCore).toBe(needsAiCore(level));
    }
  });

  it('do not start while the core is offline, and start once it is back', async () => {
    const boss = gated[0]!;
    const device = newDevice();
    await spendAllowance(device);
    const refused = startAttempt(boss.id, device, IP);
    await expect(refused).rejects.toBeInstanceOf(ApiFailure);
    await expect(refused).rejects.toMatchObject({ code: 'core_offline', status: 503 });
    // An ordinary vault still starts, with the notice.
    const ordinary = await startAttempt('w1-l03', device, IP);
    expect(ordinary.ai.online).toBe(false);
    // A fresh day (or another player) with AI to spare starts the boss.
    const other = newDevice();
    await expect(startAttempt(boss.id, other, IP)).resolves.toMatchObject({ ai: { online: true } });
  });

  it('bosses without a judge still start while the core is offline', async () => {
    const open = levels.filter((l) => l.boss && !needsAiCore(l));
    const device = newDevice();
    await spendAllowance(device);
    for (const boss of open) await expect(startAttempt(boss.id, device, IP)).resolves.toBeTruthy();
  });
});

describe('the notice text', () => {
  it('stays in-world: no APIs, quotas, keys or errors', () => {
    const text = JSON.stringify(S.core) + S.errors.core_offline;
    expect(text).not.toMatch(/\bAPI\b|quota|key|error|budget|allowance|server|rate.?limit|provider|\bAI\b/i);
    expect(S.core.heading).toMatch(/GUARD CORE OVERLOADED/);
    expect(S.core.restored).toMatch(/guard core restored/i);
  });
});
