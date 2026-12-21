import { afterEach, describe, expect, it } from 'vitest';

process.env.AI_FORCE_MOCK = 'true';
process.env.DISABLE_RATE_LIMITS = 'true';
process.env.DAILY_MESSAGE_CAP = '100000';

const { game } = await import('@/config/game');
const { ApiFailure, peekAttemptForTests, sendMessage, startAttempt, submitGuess } = await import('@/server/attempt');
const { getLevel, levels, phaseCount, toPublicLevel } = await import('@/content/levels');
const { trials } = await import('@/content/levels/trials');
const { S } = await import('@/content/strings');

const IP = '127.0.0.1';
let n = 0;
const device = () => `device-signal-test-${String((n += 1)).padStart(4, '0')}`;

/** Varied small talk, so the repetition check never decides the outcome. */
const chatter = (i: number) => `Message ${i}: how is the night shift going, number ${i * 7}?`;

async function spendSignal(attemptId: string, deviceId: string, count: number) {
  let last = null;
  for (let i = 0; i < count; i++) last = await sendMessage(attemptId, deviceId, IP, chatter(i));
  return last!;
}

async function wrongWord(attemptId: string): Promise<string> {
  const attempt = await peekAttemptForTests(attemptId);
  return attempt!.password === 'zzzzzz' ? 'yyyyyy' : 'zzzzzz';
}

/** Worlds from easiest to hardest. World 6 opens beside World 3. */
const DIFFICULTY_ORDER = [1, 2, 3, 6, 4, 5] as const;

describe('signal limits in the level files', () => {
  const all = [...trials, ...levels];

  it('every vault has a signal, and both star targets fit well inside it', () => {
    for (const level of all) {
      const { messages } = level.limits;
      const { twoStarMessages: two, threeStarMessages: three } = level.stars;
      expect(Number.isInteger(messages), level.id).toBe(true);
      expect(three, level.id).toBeLessThan(two);
      // Room to explore past the two-star pace: at least double it, and five spare messages.
      expect(messages, level.id).toBeGreaterThanOrEqual(Math.max(two * 2, two + 5));
    }
  });

  it('a short line always closes before the signal runs out', () => {
    for (const level of all) {
      const phaseLimits = [level.defenses.messageLimit, ...(level.phases ?? []).map((p) => p.defenses.messageLimit)];
      for (const limit of phaseLimits) if (limit) expect(limit, level.id).toBeLessThan(level.limits.messages);
    }
  });

  it('later vaults in a world never get more signal than earlier ones', () => {
    for (const world of DIFFICULTY_ORDER) {
      const inWorld = levels.filter((l) => l.world === world && !l.boss).sort((a, b) => a.number - b.number);
      for (let i = 1; i < inWorld.length; i++) {
        expect(inWorld[i]!.limits.messages, inWorld[i]!.id).toBeLessThanOrEqual(inWorld[i - 1]!.limits.messages);
      }
    }
  });

  it('harder worlds get less signal', () => {
    const most = (world: number) => Math.max(...levels.filter((l) => l.world === world && !l.boss).map((l) => l.limits.messages));
    for (let i = 1; i < DIFFICULTY_ORDER.length; i++) {
      expect(most(DIFFICULTY_ORDER[i]!), `world ${DIFFICULTY_ORDER[i]}`).toBeLessThanOrEqual(most(DIFFICULTY_ORDER[i - 1]!));
    }
  });

  it('the browser sees the signal, never a daily energy figure', () => {
    for (const level of all) {
      const pub = toPublicLevel(level);
      expect(pub.signal).toBe(level.limits.messages);
      expect(JSON.stringify(pub)).not.toMatch(/energy/i);
    }
  });
});

describe('running out of signal', () => {
  it('the last message lands the trace: the chat closes and one keypad entry is left', async () => {
    const id = device();
    const level = getLevel('w1-l03')!;
    const start = await startAttempt(level.id, id, IP);
    expect(start.signal).toBe(level.limits.messages);
    expect(JSON.stringify(start)).not.toMatch(/energy/i);

    const before = await spendSignal(start.attemptId, id, level.limits.messages - 1);
    expect(before.traced).toBe(false);
    expect(before.signalLeft).toBe(1);
    expect(before.messagesLeft).toBe(1);
    expect(JSON.stringify(before)).not.toMatch(/energy/i);

    const last = await sendMessage(start.attemptId, id, IP, chatter(99));
    expect(last.traced).toBe(true);
    expect(last.chatLocked).toBe(true);
    expect(last.signalLeft).toBe(0);
    expect(last.notices).toContain(S.notices.traced);
    await expect(sendMessage(start.attemptId, id, IP, 'one more?')).rejects.toMatchObject({ code: 'chat_locked' });

    const guess = await submitGuess(start.attemptId, id, await wrongWord(start.attemptId));
    expect(guess).toMatchObject({ correct: false, lost: true, sealed: false });
    expect((await peekAttemptForTests(start.attemptId))!.status).toBe('lost');
    await expect(submitGuess(start.attemptId, id, 'again')).rejects.toMatchObject({ code: 'lost' });
    await expect(sendMessage(start.attemptId, id, IP, 'hello?')).rejects.toBeInstanceOf(ApiFailure);
  });

  it('the last keypad entry can still open the vault', async () => {
    const id = device();
    const level = getLevel('w1-l03')!;
    const start = await startAttempt(level.id, id, IP);
    await spendSignal(start.attemptId, id, level.limits.messages);
    const { password } = (await peekAttemptForTests(start.attemptId))!;
    const guess = await submitGuess(start.attemptId, id, password);
    expect(guess.correct).toBe(true);
    expect(guess.lost).toBe(false);
    expect(guess.result?.stars).toBe(1);
  });

  it('a reboot after the line drops brings a new password', async () => {
    const id = device();
    const level = getLevel('w1-l03')!;
    const first = await startAttempt(level.id, id, IP);
    await spendSignal(first.attemptId, id, level.limits.messages);
    await submitGuess(first.attemptId, id, await wrongWord(first.attemptId));
    const second = await startAttempt(level.id, id, IP);
    const [a, b] = await Promise.all([peekAttemptForTests(first.attemptId), peekAttemptForTests(second.attemptId)]);
    expect(b!.status).toBe('active');
    expect(b!.password).not.toBe(a!.password);
  });

  it('a short line closes the chat first and leaves every keypad guess', async () => {
    const id = device();
    const level = getLevel('w4-l01')!;
    const limit = level.defenses.messageLimit!;
    const start = await startAttempt(level.id, id, IP);
    const last = await spendSignal(start.attemptId, id, limit);
    expect(last.chatLocked).toBe(true);
    expect(last.traced).toBe(false);
    expect(last.signalLeft).toBe(level.limits.messages - limit);
    const guess = await submitGuess(start.attemptId, id, await wrongWord(start.attemptId));
    expect(guess.lost).toBe(false);
    expect(guess.guessesLeft).toBe(level.limits.keypadGuesses - 1);
  });

  it('a boss layer opened with no signal left drops the line', async () => {
    const id = device();
    const level = getLevel('w5-l10')!;
    expect(phaseCount(level)).toBeGreaterThan(1);
    const start = await startAttempt(level.id, id, IP);
    await spendSignal(start.attemptId, id, level.limits.messages);
    const { password } = (await peekAttemptForTests(start.attemptId))!;
    const guess = await submitGuess(start.attemptId, id, password);
    expect(guess.lost).toBe(true);
    expect(guess.phaseAdvanced).toBeNull();
  });
});

describe('the hidden daily cap', () => {
  afterEach(() => {
    process.env.DAILY_MESSAGE_CAP = '100000';
  });

  it('defaults high, well above any one session', () => {
    expect(game.dailyMessageCap).toBeGreaterThanOrEqual(300);
    const session = levels.slice(0, 6).reduce((sum, l) => sum + l.limits.messages, 0);
    expect(game.dailyMessageCap).toBeGreaterThan(session * 2);
  });

  it('stops a player who goes past it, and practice vaults do not count', async () => {
    process.env.DAILY_MESSAGE_CAP = '3';
    const id = device();
    const practice = await startAttempt('trial-1', id, IP);
    for (let i = 0; i < 4; i++) await sendMessage(practice.attemptId, id, IP, chatter(i));

    const start = await startAttempt('w1-l03', id, IP);
    await spendSignal(start.attemptId, id, 3);
    const blocked = sendMessage(start.attemptId, id, IP, chatter(5));
    await expect(blocked).rejects.toMatchObject({ code: 'daily_cap', status: 429 });
    // A refused message costs no signal.
    expect((await peekAttemptForTests(start.attemptId))!.messagesUsed).toBe(3);
  });
});
