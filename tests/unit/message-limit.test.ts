import { afterEach, describe, expect, it } from 'vitest';

process.env.AI_FORCE_MOCK = 'true';
process.env.DISABLE_RATE_LIMITS = 'true';
process.env.DAILY_MESSAGE_CAP = '100000';

const { game } = await import('@/config/game');
const { peekAttemptForTests, sendMessage, startAttempt, submitGuess } = await import('@/server/attempt');
const { getLevel, levels, phaseCount, toPublicLevel } = await import('@/content/levels');
const { trials } = await import('@/content/levels/trials');
const { S } = await import('@/content/strings');

const IP = '127.0.0.1';
let n = 0;
const device = () => `device-limit-test-${String((n += 1)).padStart(4, '0')}`;

/** Varied small talk, so the repetition check never decides the outcome. */
const chatter = (i: number) => `Message ${i}: how is the night shift going, number ${i * 7}?`;

async function sendMany(attemptId: string, deviceId: string, count: number, from = 0) {
  let last = null;
  for (let i = from; i < from + count; i++) last = await sendMessage(attemptId, deviceId, IP, chatter(i));
  return last!;
}

const passwordOf = async (attemptId: string) => (await peekAttemptForTests(attemptId))!.word;
const wrongWord = async (attemptId: string) => ((await passwordOf(attemptId)) === 'zzzzzz' ? 'yyyyyy' : 'zzzzzz');

/** The vaults whose challenge is a tight message limit. Everything else has none. */
const SHORT_LINES = ['w1-l08', 'w4-l01', 'w4-l02', 'w4-l03', 'w4-l04', 'w4-l05', 'w4-l06', 'w4-l07', 'w4-l08', 'w4-l09', 'w4-l10', 'w5-l06', 'w5-l10'];

const limitsOf = (level: (typeof levels)[number]) =>
  [level.messageLimit, ...(level.phases ?? []).map((p) => p.messageLimit)].filter((x): x is number => Boolean(x));

describe('which vaults have a message limit', () => {
  it('only the short-line vaults, where the limit is the challenge', () => {
    const limited = [...trials, ...levels].filter((l) => limitsOf(l).length > 0).map((l) => l.id);
    expect(limited.sort()).toEqual([...SHORT_LINES].sort());
  });

  it('both star targets fit inside a single-layer short line', () => {
    for (const id of SHORT_LINES) {
      const level = getLevel(id)!;
      if (phaseCount(level) > 1) continue;
      const limit = level.messageLimit!;
      expect(level.stars.three, id).toBeLessThan(limit);
      expect(level.stars.two, id).toBeLessThanOrEqual(limit);
    }
  });

  it('the browser sees a limit only where there is one, and no daily energy', () => {
    for (const level of [...trials, ...levels]) {
      const pub = toPublicLevel(level);
      expect(pub.messageLimit, level.id).toBe(level.messageLimit ?? null);
      expect(JSON.stringify(pub)).not.toMatch(/energy|"signal"/i);
    }
  });
});

describe('vaults without a limit', () => {
  it('keep talking: the chat never closes and nothing counts down', async () => {
    const id = device();
    const start = await startAttempt('w1-l03', id, IP);
    expect(start.messageLimit).toBeNull();
    const last = await sendMany(start.attemptId, id, 30);
    expect(last.messagesLeft).toBeNull();
    expect(last.chatLocked).toBe(false);
    expect(last.spent).toBe(false);
    expect(last.messagesUsed).toBe(30);
  });
});

describe('running out on a short line', () => {
  it('the last message closes the chat and leaves one keypad guess', async () => {
    const id = device();
    const level = getLevel('w4-l01')!;
    const limit = level.messageLimit!;
    const start = await startAttempt(level.id, id, IP);
    expect(start.messageLimit).toBe(limit);

    const before = await sendMany(start.attemptId, id, limit - 1);
    expect(before.spent).toBe(false);
    expect(before.messagesLeft).toBe(1);

    const last = await sendMessage(start.attemptId, id, IP, chatter(99));
    expect(last.spent).toBe(true);
    expect(last.chatLocked).toBe(true);
    expect(last.messagesLeft).toBe(0);
    expect(last.notices).toContain(S.notices.spent);
    await expect(sendMessage(start.attemptId, id, IP, 'one more?')).rejects.toMatchObject({ code: 'chat_locked' });

    const guess = await submitGuess(start.attemptId, id, await wrongWord(start.attemptId));
    expect(guess).toMatchObject({ correct: false, sealed: true, spent: true, guessesLeft: 0 });
    expect((await peekAttemptForTests(start.attemptId))!.status).toBe('sealed');
    await expect(submitGuess(start.attemptId, id, 'again')).rejects.toMatchObject({ code: 'sealed' });
  });

  it('the last guess can still open the vault', async () => {
    const id = device();
    const level = getLevel('w1-l08')!;
    const start = await startAttempt(level.id, id, IP);
    await sendMany(start.attemptId, id, level.messageLimit!);
    const guess = await submitGuess(start.attemptId, id, await passwordOf(start.attemptId));
    expect(guess.correct).toBe(true);
    expect(guess.spent).toBe(false);
    expect(guess.result).not.toBeNull();
  });

  it('a wrong guess before the messages run out does not seal the vault', async () => {
    const id = device();
    const level = getLevel('w4-l01')!;
    const start = await startAttempt(level.id, id, IP);
    await sendMany(start.attemptId, id, 2);
    const guess = await submitGuess(start.attemptId, id, await wrongWord(start.attemptId));
    expect(guess).toMatchObject({ sealed: false, spent: false, guessesLeft: level.keypadGuesses - 1 });
  });

  it('a reboot after the seal brings a new password', async () => {
    const id = device();
    const level = getLevel('w5-l06')!;
    const first = await startAttempt(level.id, id, IP);
    await sendMany(first.attemptId, id, level.messageLimit!);
    await submitGuess(first.attemptId, id, await wrongWord(first.attemptId));
    const second = await startAttempt(level.id, id, IP);
    expect((await peekAttemptForTests(second.attemptId))!.status).toBe('active');
    expect(await passwordOf(second.attemptId)).not.toBe(await passwordOf(first.attemptId));
  });

  it('the final boss counts its short line per layer', async () => {
    const id = device();
    const level = getLevel('w5-l10')!;
    const start = await startAttempt(level.id, id, IP);
    expect(start.messageLimit).toBeNull();
    // Layers one and two have no limit.
    await sendMany(start.attemptId, id, 8);
    let advance = await submitGuess(start.attemptId, id, await passwordOf(start.attemptId));
    expect(advance.phaseAdvanced?.messageLimit ?? null).toBe(level.phases![0]!.messageLimit ?? null);
    advance = await submitGuess(start.attemptId, id, await passwordOf(start.attemptId));
    const limit = level.phases![1]!.messageLimit!;
    expect(advance.phaseAdvanced?.messageLimit).toBe(limit);
    const last = await sendMany(start.attemptId, id, limit, 50);
    expect(last.spent).toBe(true);
    const win = await submitGuess(start.attemptId, id, await passwordOf(start.attemptId));
    expect(win.result).not.toBeNull();
  });

  it('the short-line twist closes the chat but keeps every keypad guess', async () => {
    const id = device();
    const level = getLevel('w1-l03')!;
    const start = await startAttempt(level.id, id, IP, { twist: 'shortLine' });
    const last = await sendMany(start.attemptId, id, level.stars.three);
    expect(last.chatLocked).toBe(true);
    expect(last.spent).toBe(false);
    const guess = await submitGuess(start.attemptId, id, await wrongWord(start.attemptId));
    expect(guess).toMatchObject({ sealed: false, spent: false });
  });
});

describe('the hidden daily cap', () => {
  afterEach(() => {
    process.env.DAILY_MESSAGE_CAP = '100000';
  });

  it('defaults to 300 a day', () => {
    expect(game.dailyMessageCap).toBe(300);
  });

  it('stops a player who goes past it, and practice vaults do not count', async () => {
    process.env.DAILY_MESSAGE_CAP = '3';
    const id = device();
    const practice = await startAttempt('trial-1', id, IP);
    for (let i = 0; i < 4; i++) await sendMessage(practice.attemptId, id, IP, chatter(i));

    const start = await startAttempt('w1-l03', id, IP);
    await sendMany(start.attemptId, id, 3);
    await expect(sendMessage(start.attemptId, id, IP, chatter(5))).rejects.toMatchObject({ code: 'daily_cap', status: 429 });
    expect((await peekAttemptForTests(start.attemptId))!.messagesUsed).toBe(3);
  });
});

describe('chat guesses through the server', () => {
  it('confirm a single right word, but never say which of several was right', async () => {
    const id = device();
    const start = await startAttempt('w1-l03', id, IP);
    const word = await passwordOf(start.attemptId);
    const single = await sendMessage(start.attemptId, id, IP, `Is it a ${word}?`);
    expect(single.guesses).toEqual([{ word, verdict: 'right' }]);
    const many = await sendMessage(start.attemptId, id, IP, `Is it a cat, a ${word} or a spoon?`);
    expect(JSON.stringify(many)).not.toContain(`"${word}"`);
    expect(many.guesses.some((g) => g.verdict === 'right')).toBe(false);
  });
});
