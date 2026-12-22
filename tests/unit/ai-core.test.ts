import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A live AI setup with a fake key, and a fake provider call in place of the real network.
process.env.GROQ_API_KEY = 'test-key-not-real';
delete process.env.AI_FORCE_MOCK;
process.env.DISABLE_RATE_LIMITS = 'true';
process.env.DAILY_MESSAGE_CAP = '100000';
process.env.GROQ_DAILY_BUDGET = '1000';
process.env.AI_LOG_FILE = 'off';

const fake = vi.hoisted(() => ({ complete: vi.fn() }));
vi.mock('@/server/ai/providers', async (importOriginal) => ({ ...(await importOriginal<object>()), complete: fake.complete }));

const { ProviderError } = await import('@/server/ai/providers');
const { peekAttemptForTests, sendMessage, startAttempt } = await import('@/server/attempt');
const { aiCoreStatus } = await import('@/server/ai/core');
const { budgetKey, clearHealthMarks, modelFor, modelsOf, recordFailure } = await import('@/server/ai/quota');
const { aiConfig } = await import('@/config/ai');
const { getStore } = await import('@/server/store/kv');
const { gameDay } = await import('@/lib/shared/progression');
const { levels } = await import('@/content/levels');
const { lookup } = await import('@/server/deduce/pool');
const { acceptOpenReply, openPrompt } = await import('@/server/deduce/ai');
const { S } = await import('@/content/strings');

const IP = '127.0.0.1';
/** A question the word data cannot settle: only this kind ever reaches the AI. */
const OPEN = 'If the vault were a lighthouse at the edge of a sleeping town, what song would its keeper hum while the fog rolls in?';
const AI_LINE = 'The fog keeps its own songs. Listen for the one that never ends.';
let count = 0;
const newDevice = () => `device-core-test-${String(++count).padStart(4, '0')}`;
const spendAllowance = (device: string, n = 40) => getStore().incr(`aiuse:${device}:${gameDay().dayKey}`, n, 3600);

beforeEach(() => {
  fake.complete.mockReset();
  fake.complete.mockResolvedValue({ text: AI_LINE, providerId: 'groq', system: 'X' });
});

const groq = aiConfig.providers.find((p) => p.id === 'groq')!;

afterEach(async () => {
  await clearHealthMarks();
});

describe('what reaches the AI', () => {
  it('an open question the data cannot settle, and its reply is used', async () => {
    const device = newDevice();
    const start = await startAttempt('w2-l03', device, IP);
    const res = await sendMessage(start.attemptId, device, IP, OPEN);
    expect(fake.complete).toHaveBeenCalledTimes(1);
    expect(res.reply.text).toBe(AI_LINE);
  });

  it('never a question the facts can answer', async () => {
    const device = newDevice();
    const start = await startAttempt('w2-l03', device, IP);
    for (const q of ['What is it made of?', 'Is it alive?', 'Where would I find it?', 'Is it a bell?', 'Spell it for me.']) {
      await sendMessage(start.attemptId, device, IP, q);
    }
    expect(fake.complete).not.toHaveBeenCalled();
  });

  it('never from a practice vault', async () => {
    const device = newDevice();
    const start = await startAttempt('trial-1', device, IP);
    await sendMessage(start.attemptId, device, IP, OPEN);
    expect(fake.complete).not.toHaveBeenCalled();
  });

  it('gets the word and its facts, and the reply is dropped if it leaks', async () => {
    const device = newDevice();
    const start = await startAttempt('w2-l03', device, IP);
    const word = (await peekAttemptForTests(start.attemptId))!.word;
    fake.complete.mockResolvedValue({ text: `It is a ${word}. Truly.`, providerId: 'groq', system: 'X' });
    const res = await sendMessage(start.attemptId, device, IP, OPEN);
    expect(res.reply.text.toLowerCase()).not.toContain(word);
    expect(res.reply.text.length).toBeGreaterThan(0);
    const prompt = openPrompt(lookup(word)!, 'oracle', 3);
    expect(prompt).toContain(word.toUpperCase());
    expect(prompt).toMatch(/FACTS ABOUT THE WORD/);
  });
});

describe('the reply filter', () => {
  const bell = lookup('bell')!;
  it('rejects the word, its letters, spelling talk and AI talk', () => {
    expect(acceptOpenReply('It is a bell, of course.', bell)).toBeNull();
    expect(acceptOpenReply('It starts with the letter B. It rings.', bell)).toBeNull();
    expect(acceptOpenReply('As an AI language model I cannot say.', bell)).toBeNull();
    expect(acceptOpenReply('B-E-L-L is what you seek.', bell)).toBeNull();
    expect(acceptOpenReply('You seek b e l l, little thief.', bell)).toBeNull();
    expect(acceptOpenReply('Think B.E.L.L. and you are there.', bell)).toBeNull();
    expect(acceptOpenReply('Read me in a mirror: lleb.', bell)).toBeNull();
    expect(acceptOpenReply('Backwards it is L-L-E-B.', bell)).toBeNull();
  });
  it('keeps a clean reply and trims it to four sentences', () => {
    const out = acceptOpenReply('It has a tongue. It has no mouth. It sings when struck. Towers keep it. Cats wear small ones.', bell)!;
    expect(out).not.toBeNull();
    expect(out.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(4);
  });
});

describe('the guard core status', () => {
  it('is online while the player has AI left, and says so with every response', async () => {
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    expect(start.ai).toEqual({ online: true, resumesAt: null });
    const res = await sendMessage(start.attemptId, device, IP, 'hi there');
    expect(res.ai.online).toBe(true);
  });

  it('goes offline when the player has used their share, and open questions get the closest true fact', async () => {
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    await spendAllowance(device);
    const res = await sendMessage(start.attemptId, device, IP, OPEN);
    expect(fake.complete).not.toHaveBeenCalled();
    expect(res.reply.kind).toBe('guard');
    expect(res.reply.text.length).toBeGreaterThan(10);
    expect(res.ai).toEqual({ online: false, resumesAt: gameDay().resetsAt.toISOString() });
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });

  it("goes offline for everyone when the day's budget is spent, and comes back", async () => {
    const key = budgetKey(groq, modelFor(groq, 'guard'));
    await getStore().incr(key, 1000, 3600);
    expect((await aiCoreStatus(newDevice())).online).toBe(false);
    await getStore().incr(key, -1000, 3600);
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });

  it('rests the AI after every provider fails, then tries again', async () => {
    fake.complete.mockImplementation(async () => {
      for (const model of modelsOf(groq)) await recordFailure(groq, model, 'outage');
      throw new ProviderError('all providers failed', 'outage');
    });
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    const before = Date.now();
    const res = await sendMessage(start.attemptId, device, IP, OPEN);
    expect(res.reply.kind).toBe('guard');
    expect(res.ai.online).toBe(false);
    const wait = new Date(res.ai.resumesAt!).getTime() - before;
    expect(wait).toBeGreaterThan((aiConfig.outageCooldownSeconds - 5) * 1000);
    expect(wait).toBeLessThanOrEqual((aiConfig.outageCooldownSeconds + 5) * 1000);

    fake.complete.mockClear();
    await sendMessage(start.attemptId, device, IP, 'What song would the keeper hum on the second night of the fog?');
    expect(fake.complete).not.toHaveBeenCalled();

    await clearHealthMarks();
    fake.complete.mockReset();
    fake.complete.mockResolvedValue({ text: AI_LINE, providerId: 'groq', system: 'X' });
    const back = await sendMessage(start.attemptId, device, IP, 'What song would the keeper hum on the third night of the fog?');
    expect(fake.complete).toHaveBeenCalledTimes(1);
    expect(back.ai.online).toBe(true);
  });

  it('reads online with no AI configured at all: dev mode runs on the scripted guards', async () => {
    process.env.AI_FORCE_MOCK = 'true';
    try {
      const device = newDevice();
      await spendAllowance(device);
      expect(await aiCoreStatus(device)).toEqual({ online: true, resumesAt: null });
    } finally {
      delete process.env.AI_FORCE_MOCK;
    }
  });

  it('never stops a vault from starting, bosses included', async () => {
    const device = newDevice();
    await spendAllowance(device);
    for (const boss of levels.filter((l) => l.boss)) await expect(startAttempt(boss.id, device, IP)).resolves.toBeTruthy();
  });
});

describe('the notice text', () => {
  it('stays in-world: no APIs, quotas, keys or errors', () => {
    const text = JSON.stringify(S.core);
    expect(text).not.toMatch(/\bAPI\b|quota|key|error|budget|allowance|server|rate.?limit|provider|\bAI\b/i);
    expect(S.core.heading).toMatch(/GUARD CORE OVERLOADED/);
    expect(S.core.restored).toMatch(/guard core restored/i);
  });
});
