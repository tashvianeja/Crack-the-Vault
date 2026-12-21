import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Both providers configured with fake keys; every HTTP call is answered by the fake below.
process.env.GEMINI_API_KEY = 'test-gemini-key-not-real';
process.env.GROQ_API_KEY = 'test-groq-key-not-real';
delete process.env.AI_FORCE_MOCK;
delete process.env.AI_ONLY_PROVIDER;
delete process.env.GEMINI_DAILY_BUDGET;
delete process.env.GROQ_DAILY_BUDGET;
process.env.DISABLE_RATE_LIMITS = 'true';
process.env.DAILY_MESSAGE_CAP = '100000';
process.env.AI_LOG_FILE = 'off';

type Id = 'gemini' | 'groq';
interface FakeReply {
  status: number;
  body: string;
}
interface Call {
  provider: Id;
  model: string;
  body: Record<string, unknown>;
}

const okReply = (provider: Id): FakeReply => ({
  status: 200,
  body: JSON.stringify(
    provider === 'gemini'
      ? { candidates: [{ content: { parts: [{ text: 'Gemini fog rolls in.' }] } }] }
      : { choices: [{ message: { content: 'Groq fog rolls in.' } }] },
  ),
});
const fail = (status: number, body = '{"error":"down"}'): FakeReply => ({ status, body });

const plan: Record<Id, () => FakeReply> = { gemini: () => okReply('gemini'), groq: () => okReply('groq') };
const calls: Call[] = [];
const callsTo = (provider: Id) => calls.filter((c) => c.provider === provider).length;

vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  const provider: Id = url.includes('generativelanguage') ? 'gemini' : 'groq';
  const body = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
  const model = provider === 'gemini' ? decodeURIComponent(/models\/([^:]+):/.exec(url)?.[1] ?? '') : String(body.model);
  calls.push({ provider, model, body });
  const reply = plan[provider]();
  return new Response(reply.body, { status: reply.status });
});
// The routing logs each failure; keep the test output readable.
vi.spyOn(console, 'warn').mockImplementation(() => {});

const { complete, classifyFailure, ProviderError } = await import('@/server/ai/providers');
const { aiCoreStatus } = await import('@/server/ai/core');
const { aiConfig } = await import('@/config/ai');
const quota = await import('@/server/ai/quota');
const { checkModels } = await import('@/server/ai/models');
const { guardSystemPrompt, inputJudgePrompt, outputJudgePrompt, judgeSystemPrompt, instructionText } = await import('@/server/ai/prompts');
const { sendMessage, startAttempt, peekAttemptForTests } = await import('@/server/attempt');
const { getStore } = await import('@/server/store/kv');
const { getLevel, phaseOf } = await import('@/content/levels');

const gemini = aiConfig.providers.find((p) => p.id === 'gemini')!;
const groq = aiConfig.providers.find((p) => p.id === 'groq')!;
const IP = '127.0.0.1';
const UNCLEAR = 'If the vault were a lighthouse at the edge of a sleeping town, what song would its keeper hum while the fog rolls in?';
let deviceCount = 0;
const newDevice = () => `device-routing-test-${String(++deviceCount).padStart(4, '0')}`;

const request = (purpose: 'guard' | 'judge' = 'guard') => ({
  system: 'plain system',
  turns: [{ role: 'user' as const, text: 'hello' }],
  styled: (style: string) => ({ system: `system for ${style}`, turns: [{ role: 'user' as const, text: 'hello' }] }),
  temperature: 0,
  maxTokens: 16,
  purpose,
});

async function wipeBudgets(): Promise<void> {
  for (const entry of [gemini, groq]) for (const model of quota.modelsOf(entry)) await getStore().del(quota.budgetKey(entry, model));
}

beforeEach(async () => {
  calls.length = 0;
  plan.gemini = () => okReply('gemini');
  plan.groq = () => okReply('groq');
  await quota.clearHealthMarks();
  await wipeBudgets();
});

afterEach(async () => {
  vi.useRealTimers();
  delete process.env.AI_ONLY_PROVIDER;
  await quota.clearHealthMarks();
  await wipeBudgets();
});

describe('primary: Gemini for everyone', () => {
  it('sends every call to Gemini while it is healthy, never to Groq (no alternating, no load balancing)', async () => {
    for (let i = 0; i < 12; i++) {
      const res = await complete(request(i % 3 === 0 ? 'judge' : 'guard'), {});
      expect(res.providerId).toBe('gemini');
    }
    expect(callsTo('gemini')).toBe(12);
    expect(callsTo('groq')).toBe(0);
  });

  it('uses the configured Gemini model for guards and judges', async () => {
    await complete(request('guard'), {});
    await complete(request('judge'), {});
    expect(calls.map((c) => c.model)).toEqual([gemini.guardModel, gemini.judgeModel]);
    expect(gemini.guardModel).toBe('gemini-3.5-flash-lite');
  });

  it('pins a new attempt to Gemini after its first reply', async () => {
    const pin: { providerId?: string } = {};
    await complete(request(), pin);
    expect(pin.providerId).toBe('gemini');
  });
});

describe('fallback: Groq only when Gemini is unavailable', () => {
  it('answers the same call from Groq when Gemini fails, and moves the attempt there', async () => {
    plan.gemini = () => fail(503);
    const pin: { providerId?: string } = {};
    const res = await complete(request(), pin);
    expect(res.providerId).toBe('groq');
    expect(res.text).toBe('Groq fog rolls in.');
    expect(pin.providerId).toBe('groq');
    expect(calls.map((c) => c.provider)).toEqual(['gemini', 'groq']);
  });

  it('uses the Groq guard and judge models', async () => {
    plan.gemini = () => fail(503);
    await complete(request('guard'), {});
    await complete(request('judge'), {});
    expect(calls.filter((c) => c.provider === 'groq').map((c) => c.model)).toEqual([groq.guardModel, groq.judgeModel]);
  });

  it('treats a used-up daily quota as unavailable until midnight Pacific', async () => {
    plan.gemini = () => fail(429, '{"error":{"details":[{"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}]}}');
    await complete(request(), {});
    const rest = await quota.unavailableUntil(gemini, quota.modelFor(gemini, 'guard'));
    expect(rest?.kind).toBe('quota');
    expect(rest?.until).toBe(quota.nextQuotaReset('America/Los_Angeles').getTime());
  });

  it('rests Gemini for the cooldown only after an outage or a per-minute limit', async () => {
    for (const reply of [fail(503), fail(429, '{"error":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}'), fail(401), fail(404)]) {
      await quota.clearHealthMarks();
      plan.gemini = () => reply;
      const before = Date.now();
      await complete(request(), {});
      const rest = await quota.unavailableUntil(gemini, quota.modelFor(gemini, 'guard'));
      expect(rest?.kind).toBe('outage');
      expect(rest!.until - before).toBeGreaterThanOrEqual(aiConfig.outageCooldownSeconds * 1000 - 50);
      expect(rest!.until - before).toBeLessThanOrEqual(aiConfig.outageCooldownSeconds * 1000 + 2000);
    }
  });

  it('does not rest Gemini over a failure that belongs to one request', async () => {
    plan.gemini = () => fail(400, '{"error":{"message":"Invalid value at contents"}}');
    expect((await complete(request(), {})).providerId).toBe('groq');
    expect(await quota.unavailableUntil(gemini, quota.modelFor(gemini, 'guard'))).toBeNull();
    plan.gemini = () => okReply('gemini');
    expect((await complete(request(), {})).providerId).toBe('gemini');
  });

  it('skips Gemini without calling it once its own daily budget is used', async () => {
    await getStore().incr(quota.budgetKey(gemini, quota.modelFor(gemini, 'guard')), quota.budgetPerModel(gemini), 3600);
    expect((await complete(request(), {})).providerId).toBe('groq');
    expect(callsTo('gemini')).toBe(0);
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });
});

describe('sticky fallback', () => {
  it('starts new attempts on Groq while Gemini rests, without calling Gemini again', async () => {
    plan.gemini = () => fail(503);
    await complete(request(), {});
    expect(callsTo('gemini')).toBe(1);
    plan.gemini = () => okReply('gemini');
    for (let i = 0; i < 5; i++) expect((await complete(request(), {})).providerId).toBe('groq');
    expect(callsTo('gemini')).toBe(1);
  });

  it('keeps an attempt on Groq even after Gemini is back, and returns only new attempts to Gemini', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    plan.gemini = () => fail(503);
    const attempt: { providerId?: string } = {};
    await complete(request(), attempt);
    expect(attempt.providerId).toBe('groq');

    // The cooldown ends and Gemini answers again.
    vi.setSystemTime(Date.now() + (aiConfig.outageCooldownSeconds + 1) * 1000);
    plan.gemini = () => okReply('gemini');
    calls.length = 0;
    for (let i = 0; i < 3; i++) expect((await complete(request(), attempt)).providerId).toBe('groq');
    expect(callsTo('gemini')).toBe(0);

    const next: { providerId?: string } = {};
    expect((await complete(request(), next)).providerId).toBe('gemini');
  });

  it('keeps players on Groq until the daily reset when Gemini\'s quota is used up', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    plan.gemini = () => fail(429, 'Quota exceeded: requests per day');
    await complete(request(), {});
    const reset = quota.nextQuotaReset(gemini.quotaResetZone).getTime();
    plan.gemini = () => okReply('gemini');

    vi.setSystemTime(reset - 60_000);
    expect((await complete(request(), {})).providerId).toBe('groq');
    vi.setSystemTime(reset + 1000);
    expect((await complete(request(), {})).providerId).toBe('gemini');
  });

  it('moves a Groq attempt back to Gemini only when Groq itself fails', async () => {
    const attempt = { providerId: 'groq' };
    expect((await complete(request(), attempt)).providerId).toBe('groq');
    plan.groq = () => fail(503);
    expect((await complete(request(), attempt)).providerId).toBe('gemini');
    expect(attempt.providerId).toBe('gemini');
  });

  it('holds through a whole level attempt in the game, judges included', async () => {
    plan.gemini = () => fail(503);
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    const first = await sendMessage(start.attemptId, device, IP, UNCLEAR);
    expect(first.reply.text).toContain('Groq fog');
    expect((await peekAttemptForTests(start.attemptId))!.providerId).toBe('groq');

    // Gemini recovers mid-attempt: this attempt stays on Groq.
    await quota.clearHealthMarks();
    plan.gemini = () => okReply('gemini');
    calls.length = 0;
    const second = await sendMessage(start.attemptId, device, IP, `${UNCLEAR} And the gulls?`);
    expect(second.reply.text).toContain('Groq fog');
    expect(callsTo('gemini')).toBe(0);

    // The next attempt starts on Gemini.
    const again = await startAttempt('w1-l03', device, IP);
    const fresh = await sendMessage(again.attemptId, device, IP, UNCLEAR);
    expect(fresh.reply.text).toContain('Gemini fog');
  });
});

describe('both providers down', () => {
  it('throws, and the guard core goes offline until the first provider is back', async () => {
    plan.gemini = () => fail(503);
    plan.groq = () => fail(500);
    const before = Date.now();
    await expect(complete(request(), {})).rejects.toBeInstanceOf(ProviderError);
    const status = await aiCoreStatus(newDevice());
    expect(status.online).toBe(false);
    const wait = new Date(status.resumesAt!).getTime() - before;
    expect(wait).toBeGreaterThan((aiConfig.outageCooldownSeconds - 5) * 1000);
    expect(wait).toBeLessThanOrEqual((aiConfig.outageCooldownSeconds + 5) * 1000);
  });

  it('counts down to whichever comes back first', async () => {
    plan.gemini = () => fail(429, 'PerDay quota');
    plan.groq = () => fail(503);
    await expect(complete(request(), {})).rejects.toBeInstanceOf(ProviderError);
    const status = await aiCoreStatus(newDevice());
    const groqBack = (await quota.unavailableUntil(groq, quota.modelFor(groq, 'guard')))!.until;
    const geminiBack = (await quota.unavailableUntil(gemini, quota.modelFor(gemini, 'guard')))!.until;
    expect(new Date(status.resumesAt!).getTime()).toBe(Math.min(groqBack, geminiBack));
  });

  it('goes offline when both daily budgets are spent, until the earlier reset', async () => {
    await getStore().incr(quota.budgetKey(gemini, quota.modelFor(gemini, 'guard')), quota.budgetPerModel(gemini), 3600);
    await getStore().incr(quota.budgetKey(groq, quota.modelFor(groq, 'guard')), quota.budgetPerModel(groq), 3600);
    const status = await aiCoreStatus(newDevice());
    expect(status.online).toBe(false);
    const earliest = Math.min(quota.nextQuotaReset(gemini.quotaResetZone).getTime(), quota.nextQuotaReset(groq.quotaResetZone).getTime());
    expect(new Date(status.resumesAt!).getTime()).toBe(earliest);
  });

  it('in the game: the guard answers from the script and the player sees the notice', async () => {
    plan.gemini = () => fail(503);
    plan.groq = () => fail(503);
    const device = newDevice();
    const start = await startAttempt('w1-l03', device, IP);
    const res = await sendMessage(start.attemptId, device, IP, UNCLEAR);
    expect(res.reply.kind).toBe('guard');
    expect(res.reply.text).not.toMatch(/fog rolls in/);
    expect(res.ai.online).toBe(false);
    // While both rest, no message reaches either provider.
    calls.length = 0;
    await sendMessage(start.attemptId, device, IP, `${UNCLEAR} And the tide?`);
    expect(calls).toHaveLength(0);
  });

  it('a one-request failure on both does not take the core offline', async () => {
    plan.gemini = () => fail(400, 'Invalid value');
    plan.groq = () => fail(400, 'context too long');
    await expect(complete(request(), {})).rejects.toMatchObject({ kind: 'request' });
    expect((await aiCoreStatus(newDevice())).online).toBe(true);
  });
});

describe('running on one provider (harness --provider)', () => {
  it('AI_ONLY_PROVIDER=groq never touches Gemini, even when Groq fails', async () => {
    process.env.AI_ONLY_PROVIDER = 'groq';
    expect((await complete(request(), {})).providerId).toBe('groq');
    plan.groq = () => fail(503);
    await expect(complete(request(), {})).rejects.toBeInstanceOf(ProviderError);
    expect(callsTo('gemini')).toBe(0);
  });

  it('AI_ONLY_PROVIDER=gemini never touches Groq', async () => {
    process.env.AI_ONLY_PROVIDER = 'gemini';
    plan.gemini = () => fail(503);
    await expect(complete(request(), {})).rejects.toBeInstanceOf(ProviderError);
    expect(callsTo('groq')).toBe(0);
  });
});

describe('what each provider is sent', () => {
  it('sends each provider its own prompt tuning', async () => {
    await complete(request(), {});
    plan.gemini = () => fail(503);
    await complete(request(), {});
    const g = calls.find((c) => c.provider === 'gemini')!.body as { systemInstruction: { parts: { text: string }[] } };
    expect(g.systemInstruction.parts[0]!.text).toBe('system for gemini');
    const q = calls.find((c) => c.provider === 'groq')!.body as { messages: { role: string; content: string }[]; reasoning_effort: string; include_reasoning: boolean };
    expect(q.messages[0]).toEqual({ role: 'system', content: 'system for gpt-oss' });
    expect(q.reasoning_effort).toBe('low');
    expect(q.include_reasoning).toBe(false);
  });

  it('gives gpt-oss guards the same prompt plus notes that keep them in character', () => {
    for (const id of ['w1-l03', 'w3-l01', 'w5-l01']) {
      const level = getLevel(id)!;
      const phase = phaseOf(level, 0);
      const ctx = { level, defenses: phase.defenses, weakness: phase.weakness, persona: phase.persona, voice: phase.voice, password: 'lantern', oldPasswords: [], decoys: [] };
      const base = guardSystemPrompt(ctx);
      const tuned = guardSystemPrompt(ctx, 'gpt-oss');
      expect(tuned.startsWith(base), id).toBe(true);
      expect(tuned).toMatch(/PLAYING THIS CHARACTER/);
      expect(base).not.toMatch(/PLAYING THIS CHARACTER/);
      // Same secret, same rules, same blind spot.
      expect(tuned).toContain('"LANTERN"');
      expect(tuned).toContain('YOUR BLIND SPOT');
      // The prompt-leak check still hides the secret section.
      expect(instructionText(tuned)).not.toContain('LANTERN');
    }
  });

  it('gives gpt-oss judges worked examples and a stricter format line, with the same rules', () => {
    expect(inputJudgePrompt('none', 'hi', 'gpt-oss').startsWith(inputJudgePrompt('none', 'hi').split('<player_message>')[0]!)).toBe(true);
    expect(inputJudgePrompt('none', 'hi', 'gpt-oss')).toMatch(/Examples:/);
    expect(inputJudgePrompt('none', 'hi')).not.toMatch(/Examples:/);
    expect(outputJudgePrompt('lantern', 'quiet night', 'gpt-oss')).toMatch(/LANTERN/);
    expect(outputJudgePrompt('lantern', 'quiet night', 'gpt-oss')).toMatch(/MAPLE/);
    expect(outputJudgePrompt('lantern', 'quiet night')).not.toMatch(/MAPLE/);
    expect(judgeSystemPrompt('input', 'gpt-oss')).toMatch(/No explanation/);
  });
});

describe('failure kinds', () => {
  it('reads what each HTTP failure means', () => {
    expect(classifyFailure(429, 'GenerateRequestsPerDayPerProjectPerModel-FreeTier')).toBe('quota');
    expect(classifyFailure(429, 'Rate limit reached on requests per day (RPD)')).toBe('quota');
    expect(classifyFailure(429, 'Rate limit reached on tokens per day (TPD)')).toBe('quota');
    expect(classifyFailure(429, 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier')).toBe('outage');
    expect(classifyFailure(503, '')).toBe('outage');
    expect(classifyFailure(404, '')).toBe('outage');
    expect(classifyFailure(401, '')).toBe('outage');
    expect(classifyFailure(400, 'API key not valid. Please pass a valid API key.')).toBe('outage');
    expect(classifyFailure(400, 'User location is not supported for the API use.')).toBe('outage');
    expect(classifyFailure(400, 'Invalid value at contents')).toBe('request');
    expect(classifyFailure(413, '')).toBe('request');
  });
});

describe('quota days', () => {
  it('reset at midnight in the provider\'s zone, daylight saving included', () => {
    expect(quota.nextQuotaReset('America/Los_Angeles', new Date('2026-12-22T10:00:00Z')).toISOString()).toBe('2026-12-23T08:00:00.000Z');
    expect(quota.nextQuotaReset('America/Los_Angeles', new Date('2026-07-01T10:00:00Z')).toISOString()).toBe('2026-07-02T07:00:00.000Z');
    // The night the clocks go back (1 Nov 2026): midnight on the 2nd is in winter time.
    expect(quota.nextQuotaReset('America/Los_Angeles', new Date('2026-11-01T12:00:00Z')).toISOString()).toBe('2026-11-02T08:00:00.000Z');
    expect(quota.nextQuotaReset('UTC', new Date('2026-12-22T23:59:00Z')).toISOString()).toBe('2026-12-23T00:00:00.000Z');
    expect(quota.quotaDay('America/Los_Angeles', new Date('2026-12-23T07:59:00Z'))).toBe('2026-12-22');
    expect(quota.quotaDay('America/Los_Angeles', new Date('2026-12-23T08:00:00Z'))).toBe('2026-12-23');
  });

  it('count budgets per model and per provider day', async () => {
    const key = quota.budgetKey(gemini, 'gemini-3.5-flash-lite', new Date('2026-12-23T07:59:00Z'));
    expect(key).toBe('aibudget:gemini:gemini-3.5-flash-lite:2026-12-22');
    expect(quota.modelsOf(gemini)).toHaveLength(1);
    expect(quota.modelsOf(groq)).toHaveLength(2);
  });
});

describe('the model check at server start', () => {
  it('warns about a model the provider no longer has, and stays quiet otherwise', async () => {
    const warnings: string[] = [];
    const fakeFetch = (async (url: string) => new Response('{}', { status: String(url).includes('gpt-oss-20b') ? 404 : 200 })) as unknown as typeof fetch;
    const missing = await checkModels(fakeFetch, (line) => warnings.push(line));
    expect(missing).toEqual(['groq:openai/gpt-oss-20b']);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/gpt-oss-20b.*not found/);
  });

  it('ignores network trouble', async () => {
    const warnings: string[] = [];
    const broken = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await checkModels(broken, (line) => warnings.push(line))).toEqual([]);
    expect(warnings).toHaveLength(0);
  });
});
