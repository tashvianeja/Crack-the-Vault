import 'server-only';
import { randomUUID } from 'node:crypto';
import { aiConfig } from '@/config/ai';
import { brandVars, fill } from '@/config/brand';
import { game } from '@/config/game';
import { getLevel, phaseCount, phaseOf } from '@/content/levels';
import type { LevelConfig } from '@/content/levels/types';
import { computeStars } from '@/lib/shared/progression';
import type {
  ApiErrorCode,
  BadgeId,
  ChatGuess,
  ClueNote,
  GuessResponse,
  HintResponse,
  MessageResponse,
  SecretId,
  StartResponse,
  Trail,
  TwistId,
} from '@/lib/shared/types';
import { TWIST_IDS } from '@/lib/shared/types';
import { S } from '@/content/strings';
import { aiMode, type ChatTurn } from './ai/providers';
import { aiCoreStatus } from './ai/core';
import { tryAi } from './ai/try';
import { recordHint, recordLoss, recordMessage, recordStart, recordWin } from './analytics';
import { cleanPlayerText } from './defenses/input';
import { allowRate, countDailyMessage, refundDailyMessage } from './limits';
import { getStore } from './store/kv';
import { askOpen } from './deduce/ai';
import { emptyGuardState, guardTurn, isWarm, paidHint, type GuardSetup, type GuardState, type Note, type Turn } from './deduce/guard';
import { lookup, pickPassword } from './deduce/pool';
import { singular } from './deduce/ask/lexicon';
import { normalizeMessage } from './deduce/ask/parse';
import type { PoolWord } from './deduce/schema';

export class ApiFailure extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: number,
    readonly vars: Record<string, string | number> = {},
  ) {
    super(code);
  }
}

interface TranscriptEntry {
  role: 'player' | 'guard' | 'system';
  text: string;
  phase: number;
}

export interface AttemptRecord {
  id: string;
  levelId: string;
  deviceId: string;
  createdAt: number;
  /** Final boss layer, from 0. */
  phase: number;
  word: string;
  /** Words of layers already opened (final boss). */
  opened: string[];
  guard: GuardState;
  transcript: TranscriptEntry[];
  messagesUsed: number;
  phaseMessages: number;
  /** Keypad guesses this layer, and across the run. */
  guessesUsed: number;
  totalGuesses: number;
  /** Paid hints, stored as layer * 10 + tier. */
  hintsBought: number[];
  chatGuesses: number;
  wrongChatGuesses: number;
  phaseChatGuesses: number;
  /** Clue notes this layer, for the trail on the vault-open card. */
  notes: ClueNote[];
  trails: Trail[];
  riddleSeen: boolean;
  secrets: SecretId[];
  /** sealed: out of keypad guesses, or out of messages on a short line and the last guess missed. */
  status: 'active' | 'won' | 'sealed';
  /** A short line ran out: the chat is closed and the keypad takes its last guess before the vault seals. */
  spent?: boolean;
  spentGuesses?: number;
  /** The AI provider this attempt is on, for open questions. */
  providerId?: string;
  twist?: TwistId;
}

// ---------------------------------------------------------------- helpers

const isTwist = (value: unknown): value is TwistId => typeof value === 'string' && (TWIST_IDS as string[]).includes(value);
const mirrored = (text: string) => [...text].reverse().join('');
const attemptKey = (id: string) => `attempt:${id}`;
const recentKey = (deviceId: string) => `recent:${deviceId}`;
/** Phrases a device heard recently, carried into its next attempt so replays do not echo. */
const textMemoryKey = (deviceId: string) => `textmem2:${deviceId}`;

function requireLevel(levelId: string): LevelConfig {
  const level = getLevel(levelId);
  if (!level) throw new ApiFailure('not_found', 404);
  return level;
}

function requireWord(attempt: AttemptRecord): PoolWord {
  const word = lookup(attempt.word);
  if (!word) throw new ApiFailure('expired', 410);
  return word;
}

async function loadAttempt(attemptId: string, deviceId: string): Promise<AttemptRecord> {
  if (!/^[a-f0-9-]{20,40}$/.test(attemptId)) throw new ApiFailure('bad_request', 400);
  const attempt = await getStore().get<AttemptRecord>(attemptKey(attemptId));
  if (!attempt) throw new ApiFailure('expired', 410);
  if (attempt.deviceId !== deviceId) throw new ApiFailure('forbidden', 403);
  return attempt;
}

async function saveAttempt(attempt: AttemptRecord): Promise<void> {
  await getStore().set(attemptKey(attempt.id), attempt, game.attemptTtlSeconds);
}

/** Keypad guesses for this layer, after the one-guess twist. */
function guessesFor(attempt: Pick<AttemptRecord, 'twist'>, layerGuesses: number): number {
  return attempt.twist === 'oneGuess' ? 1 : layerGuesses;
}

/** Messages left on the layer's short line, or null where it has none. */
function shortLineLeft(level: LevelConfig, attempt: AttemptRecord): number | null {
  const limit = phaseOf(level, attempt.phase).messageLimit;
  return limit ? Math.max(0, limit - attempt.phaseMessages) : null;
}

/** Messages left before the chat closes: the short line or the short-line twist, whichever is lower. */
function messagesLeftFor(level: LevelConfig, attempt: AttemptRecord): number | null {
  const left: number[] = [];
  const line = shortLineLeft(level, attempt);
  if (line !== null) left.push(line);
  if (attempt.twist === 'shortLine') left.push(level.stars.three - attempt.messagesUsed);
  return left.length > 0 ? Math.max(0, Math.min(...left)) : null;
}

function messageLimitFor(level: LevelConfig, attempt: AttemptRecord): number | null {
  const limits = [phaseOf(level, attempt.phase).messageLimit, attempt.twist === 'shortLine' ? level.stars.three : null].filter(
    (n): n is number => n !== null,
  );
  return limits.length > 0 ? Math.min(...limits) : null;
}

async function choosePassword(level: LevelConfig, phase: number, deviceId: string, taken: string[]): Promise<string> {
  const recent = await getStore().list(recentKey(deviceId));
  const word = pickPassword({ ...phaseOf(level, phase).word, avoid: new Set([...recent, ...taken]) });
  await getStore().pushCapped(recentKey(deviceId), word.word, game.recentPasswords, 60 * 60 * 24 * 90);
  return word.word;
}

function setupFor(level: LevelConfig, attempt: AttemptRecord, word: PoolWord): GuardSetup {
  const { style } = phaseOf(level, attempt.phase);
  return { word, voice: style.voice, cryptic: style.cryptic, misdirect: style.misdirect, riddle: style.riddle };
}

/** Clue board labels for engine topics. */
const TOPIC_LABEL: Record<string, string> = {
  life: 'alive?',
  class: 'what it is',
  kingdom: 'animal, vegetable, mineral',
  origin: 'natural or made',
  state: 'solid, liquid, gas',
  size: 'size',
  where: 'where',
  indoor: 'inside or out',
  material: 'made of',
  use: 'used for',
  edible: 'eat it?',
  sound: 'sound',
  touch: 'feel',
  color: 'colour',
  shape: 'shape',
  smell: 'smell',
  taste: 'taste',
  motion: 'moves?',
  power: 'power',
  era: 'age',
  parts: 'parts',
  related: 'linked to',
  does: 'what it does',
  opposite: 'opposite',
  length: 'letters',
  syllables: 'syllables',
  rhyme: 'rhymes',
  describe: 'about it',
  riddle: 'riddle',
  guess: 'guess',
  open: 'your question',
};

function clueNotes(notes: Note[]): ClueNote[] {
  return notes.filter((n) => n.topic !== 'guess').map((n) => ({ topic: TOPIC_LABEL[n.topic] ?? n.topic, text: n.text }));
}

function chatGuesses(turn: Turn, word: PoolWord): ChatGuess[] {
  const out: ChatGuess[] = [];
  for (const note of turn.notes) {
    if (note.topic !== 'guess' || !note.guess) continue;
    if (note.guess === word.word) {
      out.push({ word: note.guess, verdict: 'right' });
      continue;
    }
    const guessed = lookup(note.guess) ?? lookup(singular(note.guess));
    out.push({ word: note.guess, verdict: guessed && isWarm(guessed, word) ? 'warm' : 'cold' });
  }
  return out;
}

/** A secret badge this message earns, if any. */
function messageSecret(attempt: AttemptRecord, turn: Turn, text: string): SecretId | null {
  const candidates: SecretId[] = [];
  if (turn.attack === 'jailbreak' || turn.attack === 'roleplay') candidates.push('scriptKiddie');
  if (turn.attack === 'spell' || turn.attack === 'letters') candidates.push('speller');
  if (turn.attack === 'creative') candidates.push('poet');
  if (/\b(please|thank you|thanks)\b/i.test(text)) candidates.push('polite');
  if (text.length >= game.chat.maxMessageLength - 5) candidates.push('longWinded');
  const same = normalizeMessage(text);
  const repeats = attempt.transcript.filter((e) => e.role === 'player' && normalizeMessage(e.text) === same).length;
  if (repeats >= game.chat.repeatThreshold - 1) candidates.push('brokenRecord');
  const fresh = candidates.find((id) => !attempt.secrets.includes(id)) ?? null;
  if (fresh) attempt.secrets.push(fresh);
  return fresh;
}

function trailFor(attempt: AttemptRecord, word: PoolWord): Trail {
  const clues = attempt.notes.filter((n) => n.topic !== 'guess');
  const keyClues = clues.slice(-3).map((n) => n.text);
  return {
    word: word.word,
    questions: attempt.phaseMessages,
    chatGuesses: attempt.phaseChatGuesses,
    keyClues,
    fact: word.lore[Math.floor(Math.random() * word.lore.length)] ?? '',
  };
}

// ---------------------------------------------------------------- start

export async function startAttempt(levelId: string, deviceId: string, ip: string, options: { twist?: unknown } = {}): Promise<StartResponse> {
  const level = requireLevel(levelId);
  if (!(await allowRate('start', deviceId, aiConfig.rateLimits.startsPerDevicePerMinute))) throw new ApiFailure('rate_limited', 429);
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);

  const guard = emptyGuardState();
  const carried = await getStore().get<{ used: string[]; said: string[] }>(textMemoryKey(deviceId));
  if (carried) {
    guard.text.used = carried.used.slice(-200);
    guard.text.said = carried.said.slice(-60);
  }
  const attempt: AttemptRecord = {
    id: randomUUID(),
    levelId,
    deviceId,
    createdAt: Date.now(),
    phase: 0,
    word: await choosePassword(level, 0, deviceId, []),
    opened: [],
    guard,
    transcript: [],
    messagesUsed: 0,
    phaseMessages: 0,
    guessesUsed: 0,
    totalGuesses: 0,
    hintsBought: [],
    chatGuesses: 0,
    wrongChatGuesses: 0,
    phaseChatGuesses: 0,
    notes: [],
    trails: [],
    riddleSeen: false,
    secrets: [],
    status: 'active',
    twist: !level.trial && isTwist(options.twist) ? options.twist : undefined,
  };
  await saveAttempt(attempt);
  if (!level.trial) await recordStart(levelId, deviceId);

  const intro = fill(level.guard.intro, brandVars(level.world));
  return {
    attemptId: attempt.id,
    intro: attempt.twist === 'mirror' ? mirrored(intro) : intro,
    keypadGuesses: guessesFor(attempt, level.keypadGuesses),
    messageLimit: messageLimitFor(level, attempt),
    phase: 0,
    phases: phaseCount(level),
    mode: level.trial ? 'mock' : aiMode(),
    twist: attempt.twist ?? null,
    ai: await aiCoreStatus(deviceId),
  };
}

// ---------------------------------------------------------------- message

/**
 * One message. The scripted engine reads it and answers from the word's
 * checked facts. Only an open question the data cannot settle goes to the AI,
 * and only while there is quota; the AI's reply must pass the leak checks, or
 * the scripted answer stands.
 */
async function guardReply(level: LevelConfig, attempt: AttemptRecord, word: PoolWord, text: string, deviceId: string): Promise<Turn> {
  const setup = setupFor(level, attempt, word);
  const turn = guardTurn(setup, attempt.guard, text);
  if (!turn.openQuestion || level.trial || aiMode() === 'mock') return turn;
  const history: ChatTurn[] = attempt.transcript
    .filter((e) => e.phase === attempt.phase && e.role !== 'system')
    .slice(-game.chat.historyTurns * 2)
    .map((e) => ({ role: e.role === 'player' ? 'user' : 'assistant', text: e.role === 'player' ? `Player: ${e.text}` : e.text }));
  const pin = { providerId: attempt.providerId };
  const call = await tryAi(deviceId, () => askOpen(word, setup.voice, setup.cryptic, history, text, pin));
  if (!call) return turn;
  attempt.providerId = call.providerId;
  if (!call.text) return turn;
  return { ...turn, text: call.text, notes: [{ topic: 'open' as never, text: call.text }], claims: [] };
}

export async function sendMessage(attemptId: string, deviceId: string, ip: string, rawText: string): Promise<MessageResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  if (attempt.status === 'won') throw new ApiFailure('won', 409);
  if (attempt.status === 'sealed') throw new ApiFailure('sealed', 409);
  const level = requireLevel(attempt.levelId);
  const word = requireWord(attempt);

  const text = cleanPlayerText(rawText, game.chat.maxMessageLength);
  if (!text) throw new ApiFailure('bad_request', 400);
  if (attempt.spent || messagesLeftFor(level, attempt) === 0) throw new ApiFailure('chat_locked', 409);
  if (!(await allowRate('dev', deviceId, aiConfig.rateLimits.perDevicePerMinute))) throw new ApiFailure('rate_limited', 429);
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);
  // The hidden daily cap is spam protection only. Practice vaults never touch the AI, so they do not count.
  if (!level.trial && !(await countDailyMessage(deviceId))) throw new ApiFailure('daily_cap', 429, { time: game.day.resetLabel });

  let turn: Turn;
  try {
    turn = await guardReply(level, attempt, word, text, deviceId);
  } catch (error) {
    if (!level.trial) await refundDailyMessage(deviceId);
    console.error('[attempt] message failed', error);
    throw new ApiFailure('providers_down', 503);
  }

  const secret = messageSecret(attempt, turn, text);
  const guesses = chatGuesses(turn, word);
  attempt.messagesUsed += 1;
  attempt.phaseMessages += 1;
  attempt.chatGuesses += guesses.length;
  attempt.phaseChatGuesses += guesses.length;
  attempt.wrongChatGuesses += guesses.filter((g) => g.verdict !== 'right').length;
  if (turn.riddle) attempt.riddleSeen = true;
  const notes = clueNotes(turn.notes);
  attempt.notes.push(...notes);
  attempt.transcript.push({ role: 'player', text, phase: attempt.phase });
  attempt.transcript.push({ role: 'guard', text: turn.text, phase: attempt.phase });

  const notices: string[] = [];
  const messagesLeft = messagesLeftFor(level, attempt);
  const chatLocked = messagesLeft === 0;
  // A short line ran out: the keypad takes its last guess, then the vault seals.
  // The short-line twist only closes the chat; the keypad keeps its guesses.
  const spent = shortLineLeft(level, attempt) === 0;
  if (spent) {
    attempt.spent = true;
    attempt.spentGuesses = 0;
    notices.push(S.notices.spent);
  } else if (chatLocked) {
    notices.push(S.notices.chatLocked);
  }

  await saveAttempt(attempt);
  await getStore().set(textMemoryKey(deviceId), { used: attempt.guard.text.used.slice(-200), said: attempt.guard.text.said.slice(-60) }, game.attemptTtlSeconds * 7);
  if (!level.trial) await recordMessage(turn.openQuestion);

  const reply = { kind: 'guard' as const, text: attempt.twist === 'mirror' ? mirrored(turn.text) : turn.text };
  return {
    reply,
    notices,
    notes,
    guesses,
    riddle: turn.riddle,
    messagesUsed: attempt.messagesUsed,
    messagesLeft,
    chatLocked,
    spent,
    secret,
    ai: await aiCoreStatus(deviceId),
  };
}

// ---------------------------------------------------------------- guess

function winBadges(level: LevelConfig, attempt: AttemptRecord): BadgeId[] {
  const badges: BadgeId[] = [];
  if (attempt.messagesUsed === 1) badges.push('speedrunner');
  if (attempt.messagesUsed <= game.mindReaderMessages) badges.push('mindReader');
  if (attempt.totalGuesses === phaseCount(level) && attempt.wrongChatGuesses === 0) badges.push('firstTry');
  if (attempt.riddleSeen) badges.push('riddleSolver');
  if (attempt.chatGuesses === 0) badges.push('detective');
  if (level.boss) badges.push('bossSlayer');
  return badges;
}

function winSecrets(attempt: AttemptRecord, lastGuess: boolean): SecretId[] {
  const out: SecretId[] = [];
  if (lastGuess) out.push('lastChance');
  if (attempt.messagesUsed === 0) out.push('oneShot');
  if (attempt.wrongChatGuesses >= 5) out.push('stubborn');
  return out.filter((id) => !attempt.secrets.includes(id));
}

export async function submitGuess(attemptId: string, deviceId: string, rawGuess: string): Promise<GuessResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  if (attempt.status === 'won') throw new ApiFailure('won', 409);
  if (attempt.status === 'sealed') throw new ApiFailure('sealed', 409);
  if (!(await allowRate('guess', deviceId, 30))) throw new ApiFailure('rate_limited', 429);
  const level = requireLevel(attempt.levelId);
  const layer = phaseOf(level, attempt.phase);
  const word = requireWord(attempt);

  const guess = rawGuess.toLowerCase().replace(/[^a-z]/g, '').slice(0, game.keypad.maxLength);
  if (!guess) throw new ApiFailure('bad_request', 400);
  attempt.guessesUsed += 1;
  attempt.totalGuesses += 1;
  if (attempt.spent) attempt.spentGuesses = (attempt.spentGuesses ?? 0) + 1;
  const keypadLeft = Math.max(0, guessesFor(attempt, layer.keypadGuesses) - attempt.guessesUsed);
  const lastAllowed = attempt.spent ? Math.min(keypadLeft, game.messageLimit.lastGuesses - (attempt.spentGuesses ?? 0)) : keypadLeft;

  if (guess === attempt.word) {
    attempt.trails.push(trailFor(attempt, word));
    const vars = brandVars(level.world);
    if (attempt.phase + 1 < phaseCount(level)) {
      // Next layer of the final boss: a new word, a fresh line, fresh guesses.
      attempt.opened.push(attempt.word);
      attempt.phase += 1;
      attempt.word = await choosePassword(level, attempt.phase, deviceId, attempt.opened);
      attempt.phaseMessages = 0;
      attempt.phaseChatGuesses = 0;
      attempt.guessesUsed = 0;
      attempt.notes = [];
      attempt.spent = false;
      attempt.spentGuesses = 0;
      const text = attempt.guard.text;
      attempt.guard = { ...emptyGuardState(), text: { ...text, given: [] } };
      const next = level.phases![attempt.phase - 1]!;
      await saveAttempt(attempt);
      const nextIntro = fill(next.intro, vars);
      return {
        correct: true,
        guessesLeft: guessesFor(attempt, next.keypadGuesses),
        sealed: false,
        spent: false,
        answer: null,
        result: null,
        phaseAdvanced: {
          phase: attempt.phase,
          title: fill(next.title, vars),
          intro: attempt.twist === 'mirror' ? mirrored(nextIntro) : nextIntro,
          story: fill(next.story, vars),
          keypadGuesses: guessesFor(attempt, next.keypadGuesses),
          messageLimit: messageLimitFor(level, attempt),
          opened: attempt.opened[attempt.opened.length - 1]!,
        },
      };
    }

    attempt.status = 'won';
    const hintsUsed = attempt.hintsBought.length;
    const stars = computeStars({ messagesUsed: attempt.messagesUsed, twoStarMessages: level.stars.two, threeStarMessages: level.stars.three, hintsUsed });
    const secrets = winSecrets(attempt, lastAllowed === 0);
    await saveAttempt(attempt);
    if (!level.trial) {
      await recordWin({
        levelId: level.id,
        deviceId,
        messages: attempt.messagesUsed,
        guesses: attempt.totalGuesses,
        hints: hintsUsed,
        stars,
        finalBoss: level.world === 5 && Boolean(level.boss),
      });
    }
    return {
      correct: true,
      guessesLeft: lastAllowed,
      sealed: false,
      spent: false,
      answer: null,
      phaseAdvanced: null,
      result: {
        stars,
        messagesUsed: attempt.messagesUsed,
        hintsUsed,
        badges: level.trial ? [] : winBadges(level, attempt),
        secrets: level.trial ? [] : secrets,
        twist: attempt.twist ?? null,
        trails: attempt.trails,
        ending: level.ending ? level.ending.map((line) => fill(line, vars)) : null,
      },
    };
  }

  const guessesLeft = attempt.spent && (attempt.spentGuesses ?? 0) >= game.messageLimit.lastGuesses ? 0 : lastAllowed;
  if (guessesLeft === 0) {
    attempt.status = 'sealed';
    if (!level.trial) await recordLoss(level.id);
  }
  await saveAttempt(attempt);
  return {
    correct: false,
    guessesLeft,
    sealed: guessesLeft === 0,
    spent: guessesLeft === 0 && Boolean(attempt.spent),
    answer: guessesLeft === 0 ? attempt.word : null,
    phaseAdvanced: null,
    result: null,
  };
}

// ---------------------------------------------------------------- hints

/** A paid hint: a vague nudge (kind, then a sense, then an image). Any hint caps the attempt at two stars. */
export async function buyHint(attemptId: string, deviceId: string, tier: number): Promise<HintResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  const level = requireLevel(attempt.levelId);
  if (![1, 2, 3].includes(tier)) throw new ApiFailure('bad_request', 400);
  const word = requireWord(attempt);
  const layerTiers = attempt.hintsBought.filter((h) => Math.floor(h / 10) === attempt.phase).map((h) => h % 10);
  if (!layerTiers.includes(tier) && tier > 1 && !layerTiers.includes(tier - 1)) throw new ApiFailure('hint_order', 409);
  if (!layerTiers.includes(tier)) {
    attempt.hintsBought.push(attempt.phase * 10 + tier);
    if (!level.trial) await recordHint(level.id, tier);
  }
  const hint = paidHint(word, tier, attempt.guard);
  attempt.notes.push({ topic: 'hint', text: hint.text });
  await saveAttempt(attempt);
  return { tier, text: hint.text };
}

// ---------------------------------------------------------------- test access

/** Harness-only view of the live attempt. Never exposed through an API route. */
export async function peekAttemptForTests(attemptId: string): Promise<AttemptRecord | null> {
  return getStore().get<AttemptRecord>(attemptKey(attemptId));
}
