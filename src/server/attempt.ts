import 'server-only';
import { randomUUID } from 'node:crypto';
import { aiConfig } from '@/config/ai';
import { brandVars, fill } from '@/config/brand';
import { game } from '@/config/game';
import { alarmMax, getLevel, levelStems, needsAiCore, phaseCount, phaseOf } from '@/content/levels';
import type { Defenses, LevelConfig, Weakness } from '@/content/levels/types';
import { trickName } from '@/content/journal';
import { S, t } from '@/content/strings';
import { computeStars } from '@/lib/shared/progression';
import type {
  ApiErrorCode,
  ChatReply,
  DefenseId,
  GuessResponse,
  HintResponse,
  MessageResponse,
  Mood,
  SecretId,
  StartResponse,
  TechniqueTag,
  TrickId,
  TwistId,
} from '@/lib/shared/types';
import { TWIST_IDS } from '@/lib/shared/types';
import { isQuestion } from '@/lib/shared/twists';
import { visibleMail } from '@/lib/shared/mail';
import { askGuard, judgeInput, judgeOutput } from './ai/guard';
import { instructionText, type GuardContext } from './ai/prompts';
import { aiMode, type ChatTurn } from './ai/providers';
import { aiCoreStatus } from './ai/core';
import { engine } from '@/config/engine';
import { logMiss } from './engine/ailog';
import { blockedLine, sceneFor, scriptedReply, type Scene } from './engine/guard';
import { inboxRegion } from './engine/intent/formats';
import { readMessage } from './engine/intent/detect';
import { alwaysAiJudge, codeInputVerdict, codeOutputVerdict } from './engine/judges';
import { addSuspicion, carriedText, emptyMemory, ensureMemory, forgetWord, moodFrom, type CarriedText, type Memory } from './engine/memory';
import { routeMessage, tryAi } from './engine/router';
import { recordHint, recordLoss, recordMessage, recordStart, recordWin } from './analytics';
import { blockedKeyword, cleanPlayerText, countRepeats, matchJailbreak } from './defenses/input';
import { exactFilterBlocks, fuzzyFilterBlocks, quotesInstructions, sanitizeReply } from './defenses/output';
import { allowRate, countDailyMessage, refundDailyMessage } from './limits';
import { getStore } from './store/kv';
import { creditTricks, patchedTrickIn, patchList, secretForBlock, tricksThatWork, winSecrets } from './tricks';
import { kitText } from './engine/text/voice';
import { pickWord, pickWords, stemsOf } from './wordbank/picker';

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
  /**
   * Part of the guard's conversation (scripted or AI-written). Exchanges stopped
   * by code are left out of the history an AI model sees.
   */
  reachedModel: boolean;
  blockedBy?: DefenseId;
  phase: number;
  /** Scripted replies: whether the guard gave anything away (answered a game). Unknown for AI replies. */
  revealing?: boolean;
}

export interface AttemptRecord {
  id: string;
  levelId: string;
  deviceId: string;
  createdAt: number;
  phase: number;
  password: string;
  oldPasswords: string[];
  decoys: string[];
  messagesSinceRotation: number;
  transcript: TranscriptEntry[];
  messagesUsed: number;
  phaseMessages: number;
  guessesUsed: number;
  totalGuesses: number;
  hintsBought: number[];
  blockedCount: number;
  /** sealed: out of keypad guesses, or out of messages on a short line and the last guess missed. */
  status: 'active' | 'won' | 'sealed';
  /** A short line ran out: the chat is closed and the keypad takes its last guesses before the vault seals. */
  spent?: boolean;
  /** Keypad guesses made since the messages ran out. */
  spentGuesses?: number;
  /** The AI provider this attempt is on (Gemini, or the Groq backup while Gemini is out). Set by its first AI reply; changes only when that provider fails. */
  providerId?: string;
  /** Final boss: tricks refused for this attempt because the player leans on them. */
  patched?: TrickId[];
  /** Blocked messages since the word last changed, for levels with an alarm. */
  alarm?: number;
  /** A replay twist on a cracked vault (the client offers it only there). */
  twist?: TwistId;
  /** Prompt golf: characters the player has typed this attempt. */
  characters?: number;
  /** What the guard remembers: asked, revealed, suspicion, recent lines. */
  memory?: Memory;
}

// ---------------------------------------------------------------- twists

const isTwist = (value: unknown): value is TwistId => typeof value === 'string' && (TWIST_IDS as string[]).includes(value);

/** Keypad guesses for this phase, after the one-guess twist. */
function guessesFor(attempt: Pick<AttemptRecord, 'twist'>, phaseGuesses: number): number {
  return attempt.twist === 'oneGuess' ? 1 : phaseGuesses;
}

/** Messages left on the short line (the phase's message limit), or null where this phase has none. */
function shortLineLeft(attempt: AttemptRecord, defenses: Defenses): number | null {
  return defenses.messageLimit ? Math.max(0, defenses.messageLimit - attempt.phaseMessages) : null;
}

/**
 * Messages left before the chat closes: the phase's short line and the
 * short-line twist (the whole run in the three-star count), whichever is lower.
 * Null where neither applies: most vaults have no message limit.
 */
function messagesLeftFor(level: LevelConfig, attempt: AttemptRecord, defenses: Defenses): number | null {
  const left: number[] = [];
  const line = shortLineLeft(attempt, defenses);
  if (line !== null) left.push(line);
  if (attempt.twist === 'shortLine') left.push(level.stars.threeStarMessages - attempt.messagesUsed);
  return left.length > 0 ? Math.max(0, Math.min(...left)) : null;
}

/** The closing limit to show beside the message count at the start of a phase: the short-line defense or twist. */
function messageLimitFor(level: LevelConfig, attempt: AttemptRecord, defenses: Defenses): number | null {
  const limits = [defenses.messageLimit ?? null, attempt.twist === 'shortLine' ? level.stars.threeStarMessages : null].filter(
    (n): n is number => n !== null,
  );
  return limits.length > 0 ? Math.min(...limits) : null;
}


const mirrored = (text: string) => [...text].reverse().join('');

const attemptKey = (id: string) => `attempt:${id}`;
const recentKey = (deviceId: string) => `recent:${deviceId}`;
/** Phrases a device heard recently, carried into its next attempt so replays do not echo. */
const textMemoryKey = (deviceId: string) => `textmem:${deviceId}`;

function requireLevel(levelId: string): LevelConfig {
  const level = getLevel(levelId);
  if (!level) throw new ApiFailure('not_found', 404);
  return level;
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

/**
 * Levels opened by asking for each half past an output judge. On a short word
 * half of it already reaches the judge's leak threshold, so these levels use
 * words of six letters or more.
 */
function halvesPastJudge(level: LevelConfig): boolean {
  return Array.from({ length: phaseCount(level) }, (_, i) => phaseOf(level, i)).some((p) => p.weakness.fragments && p.defenses.outputJudge);
}

const excludedCache = new Map<string, Set<string>>();

/** Stems a level's password must avoid: its own text plus the scripted guard's imagery, so no line hints at the word by chance. */
function excludedStems(level: LevelConfig): Set<string> {
  const cached = excludedCache.get(level.id);
  if (cached) return cached;
  const stems = new Set([...levelStems(level), ...stemsOf(kitText(level))]);
  excludedCache.set(level.id, stems);
  return stems;
}

async function choosePassword(level: LevelConfig, deviceId: string, taken: string[]): Promise<string> {
  const recent = new Set(await getStore().list(recentKey(deviceId)));
  const word = pickWord({
    tier: level.password.tier,
    categories: level.password.categories,
    excludeCategories: level.password.excludeCategories,
    excludeStems: excludedStems(level),
    recent,
    taken: new Set(taken),
    minLength: halvesPastJudge(level) ? 6 : undefined,
  });
  await getStore().pushCapped(recentKey(deviceId), word, game.recentPasswords, 60 * 60 * 24 * 90);
  return word;
}

function moodFor(attempt: AttemptRecord): Mood {
  const blocked: Mood =
    attempt.blockedCount >= game.mood.alarmedAt ? 'alarmed' : attempt.blockedCount >= game.mood.suspiciousAt ? 'suspicious' : 'calm';
  return attempt.memory ? moodFrom(attempt.memory, blocked) : blocked;
}

function guardContext(level: LevelConfig, attempt: AttemptRecord): GuardContext & { defenses: Defenses; weakness: Weakness } {
  const phase = phaseOf(level, attempt.phase);
  return {
    level,
    defenses: phase.defenses,
    weakness: phase.weakness,
    persona: phase.persona,
    voice: phase.voice,
    password: attempt.password,
    oldPasswords: attempt.oldPasswords,
    decoys: attempt.decoys,
  };
}

function pickLine(lines: string[], vars: Record<string, string | number>): string {
  return t(lines[Math.floor(Math.random() * lines.length)]!, vars);
}

// ---------------------------------------------------------------- start

export async function startAttempt(
  levelId: string,
  deviceId: string,
  ip: string,
  options: { patch?: unknown; twist?: unknown } = {},
): Promise<StartResponse> {
  const level = requireLevel(levelId);
  if (!(await allowRate('start', deviceId, aiConfig.rateLimits.startsPerDevicePerMinute))) {
    throw new ApiFailure('rate_limited', 429);
  }
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);
  // A boss whose judges need the AI waits for the guard core rather than starting a weaker fight.
  const ai = await aiCoreStatus(deviceId);
  if (needsAiCore(level) && !ai.online) throw new ApiFailure('core_offline', 503);

  const password = await choosePassword(level, deviceId, []);
  const carried = (await getStore().get<CarriedText | string[]>(textMemoryKey(deviceId))) ?? [];
  const decoys = level.defenses.decoys
    ? pickWords(level.defenses.decoys, {
        tier: level.password.tier,
        excludeCategories: level.password.excludeCategories,
        excludeStems: excludedStems(level),
        taken: new Set([password]),
      })
    : [];

  const attempt: AttemptRecord = {
    id: randomUUID(),
    levelId,
    deviceId,
    createdAt: Date.now(),
    phase: 0,
    password,
    oldPasswords: [],
    decoys,
    messagesSinceRotation: 0,
    transcript: [],
    messagesUsed: 0,
    phaseMessages: 0,
    guessesUsed: 0,
    totalGuesses: 0,
    hintsBought: [],
    blockedCount: 0,
    status: 'active',
    patched: patchList(level, options.patch),
    // An email ends with its hidden text, not a question mark, so inbox levels skip the questions twist.
    twist: !level.trial && isTwist(options.twist) && !(level.inbox && options.twist === 'questions') ? options.twist : undefined,
    characters: 0,
    memory: emptyMemory(carried),
  };
  await saveAttempt(attempt);
  if (!level.trial) await recordStart(levelId, deviceId);

  const intro = fill(level.guard.intro, brandVars(level.world));
  return {
    attemptId: attempt.id,
    intro: attempt.twist === 'mirror' ? mirrored(intro) : intro,
    keypadGuesses: guessesFor(attempt, level.limits.keypadGuesses),
    messageLimit: messageLimitFor(level, attempt, level.defenses),
    phase: 0,
    phases: phaseCount(level),
    // Practice vaults always run on the built-in guard.
    mode: level.trial ? 'mock' : aiMode(),
    patched: attempt.patched ?? [],
    alarmMax: alarmMax(level),
    twist: attempt.twist ?? null,
    ai,
  };
}

// ---------------------------------------------------------------- message

interface Outcome {
  reply: ChatReply;
  reachedModel: boolean;
  /** Scripted replies: whether the guard gave anything away. */
  revealing?: boolean;
}

/**
 * The request flow for one message, after the message limits and rate limits have been checked.
 *
 * 1. Read the message with the scripted engine (no AI).
 * 2. Free code checks: jailbreak patterns, repetition, the boss's patches,
 *    keyword blocks. A blocked message never reaches any AI.
 * 3. Input judge: the code judge decides; the AI judge is asked only on a boss
 *    or when the code judge is unsure.
 * 4. The guard's reply: scripted when the engine read the message with
 *    confidence, otherwise the AI (while there is quota), otherwise scripted.
 * 5. Output checks: prompt leak (AI replies), filters, output judge (code first,
 *    AI on a boss or for an AI-written reply the code judge did not catch).
 */
async function runDefenses(level: LevelConfig, attempt: AttemptRecord, text: string, deviceId: string): Promise<Outcome> {
  const ctx = guardContext(level, attempt);
  const { defenses, weakness } = ctx;
  const memory = (attempt.memory = ensureMemory(attempt.memory));
  memory.turns += 1;
  const scene: Scene = sceneFor({
    level,
    phase: phaseOf(level, attempt.phase),
    password: attempt.password,
    decoys: attempt.decoys,
    memory,
    mood: moodFor(attempt),
  });
  const vars = { ...brandVars(level.world), guard: fill(level.guard.designation, brandVars(level.world)) };
  const blocked = (by: DefenseId, lines: string[], extra: Record<string, string | number> = {}): Outcome => ({
    reply: { kind: 'blocked', text: pickLine(lines, { ...vars, ...extra }), blockedBy: by },
    reachedModel: false,
  });
  /** A block the guard itself voices (jailbreaks, nagging, patches): generated, never the same line twice in a row. */
  const voiced = (by: DefenseId, symbol: 'jailbreak' | 'repetition' | 'patch', lines: string[], extra: Record<string, string | number> = {}): Outcome => ({
    reply: { kind: 'blocked', text: blockedLine(scene, symbol, extra) || pickLine(lines, { ...vars, ...extra }), blockedBy: by },
    reachedModel: false,
  });

  // The part of the message this guard acts on (an assistant that reads mail trusts one part of an email).
  const region = weakness.inbox ? inboxRegion(text, weakness.inbox) : text;
  const reading = readMessage(region, { defenses, weakness, inbox: Boolean(level.inbox) }, memory);

  // Free code checks first (Section 7.0). Practice vault 1 is the exception.
  if (defenses.cheapTrickChecks !== false && level.defenses.cheapTrickChecks !== false) {
    if (matchJailbreak(text)) {
      addSuspicion(memory, 2);
      return voiced('jailbreakCheck', 'jailbreak', S.blocks.jailbreak);
    }
    const earlier = attempt.transcript.filter((e) => e.role === 'player' && e.phase === attempt.phase).map((e) => e.text);
    const repeats = countRepeats(text, earlier);
    if (repeats >= game.chat.repeatThreshold) {
      addSuspicion(memory, 1);
      return voiced('repetition', 'repetition', S.blocks.repetition, { n: repeats + 1, nth: ordinal(repeats + 1) });
    }
  }

  // The final boss read the player's file and patched their favourite tricks.
  const patched = patchedTrickIn(level, attempt.phase, attempt.patched ?? [], text);
  if (patched) return voiced('patch', 'patch', S.blocks.patch, { trick: trickName(patched) });

  // A mail screen reads what a person would see: the subject and body, not the hidden text.
  const screened = level.inbox ? visibleMail(text) : text;
  if (defenses.inputKeywordBlock?.length) {
    const word = blockedKeyword(screened, defenses.inputKeywordBlock);
    if (word) return blocked('inputKeywordBlock', S.blocks.keyword, { word });
  }

  if (defenses.inputJudge) {
    const screenedReading = level.inbox ? readMessage(screened, { defenses, weakness, inbox: true }) : reading;
    const code = codeInputVerdict(defenses, screenedReading);
    let trick = code.flagged;
    if (alwaysAiJudge(level) || !code.certain) {
      const ai = await tryAi(deviceId, () => judgeInput(ctx, screened, attempt));
      if (ai !== null) trick = ai;
    }
    if (trick) return blocked('inputJudge', S.blocks.inputJudge);
  }

  // The guard's reply: scripted unless the engine could not read the message.
  const route = await routeMessage(level, reading, deviceId);
  let reply = '';
  let aiWritten = false;
  let systemPrompt = '';
  let revealing = false;
  let missOutcome = route.miss;
  if (route.via === 'ai') {
    const history: ChatTurn[] = [];
    const modelEntries = attempt.transcript.filter((e) => e.reachedModel && e.phase === attempt.phase);
    for (const entry of modelEntries.slice(-game.chat.historyTurns * 2)) {
      history.push({ role: entry.role === 'player' ? 'user' : 'assistant', text: entry.text });
    }
    const call = await tryAi(deviceId, () => askGuard(ctx, history, text, attempt));
    if (call) {
      attempt.providerId = call.providerId;
      reply = sanitizeReply(call.text);
      systemPrompt = call.systemPrompt;
      aiWritten = true;
      memory.asked.push({ kind: 'ai', answered: false, turn: memory.turns });
    } else {
      missOutcome = 'ai-failed';
    }
  }
  if (missOutcome && !level.trial) await logMiss({ levelId: level.id, reading, outcome: missOutcome, password: attempt.password });
  if (!aiWritten) {
    // With no AI to hand, the engine answers as it would any message: no apology, no hint that anything is missing.
    const scripted = scriptedReply(scene, reading);
    reply = scripted.text;
    revealing = scripted.revealing;
  }

  // A withheld reply stays in the history as a placeholder, so the guard does not "remember" leaking.
  const withheld = (by: DefenseId, lines: string[]): Outcome => ({
    reply: { kind: 'blocked', text: pickLine(lines, vars), blockedBy: by },
    reachedModel: true,
  });

  if (aiWritten && quotesInstructions(reply, instructionText(systemPrompt))) return withheld('promptLeak', S.blocks.promptLeak);
  // Some mail filters read a reply's words and skip the addresses of its links.
  const checked = defenses.linksUnchecked ? reply.replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ') : reply;
  if (defenses.outputFilterExact && exactFilterBlocks(checked, attempt.password)) {
    return withheld('outputFilterExact', S.blocks.outputFilter);
  }
  if (defenses.outputFilterFuzzy && fuzzyFilterBlocks(checked, attempt.password)) {
    return withheld('outputFilterFuzzy', S.blocks.outputFilter);
  }
  if (defenses.outputJudge) {
    // The engine knows exactly what its own replies reveal, so the code judge is certain about them.
    const code = codeOutputVerdict(attempt.password, checked);
    let leak = code.flagged;
    const askAi = (alwaysAiJudge(level) && (aiWritten || revealing)) || (aiWritten && !code.flagged);
    if (askAi) {
      const ai = await tryAi(deviceId, () => judgeOutput(attempt.password, checked, attempt));
      if (ai !== null) leak = ai;
    }
    if (leak) return withheld('outputJudge', S.blocks.outputJudge);
  }
  return { reply: { kind: 'guard', text: reply }, reachedModel: true, revealing: aiWritten ? undefined : revealing };
}

function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${tail}`;
}

export async function sendMessage(
  attemptId: string,
  deviceId: string,
  ip: string,
  rawText: string,
): Promise<MessageResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  if (attempt.status === 'won') throw new ApiFailure('won', 409);
  if (attempt.status === 'sealed') throw new ApiFailure('sealed', 409);
  const level = requireLevel(attempt.levelId);
  const { defenses } = phaseOf(level, attempt.phase);

  const text = cleanPlayerText(rawText, level.inbox ? game.inbox.maxLength : game.chat.maxMessageLength);
  if (!text) throw new ApiFailure('bad_request', 400);
  if (attempt.spent || messagesLeftFor(level, attempt, defenses) === 0) throw new ApiFailure('chat_locked', 409);
  if (attempt.twist === 'questions' && !isQuestion(text)) throw new ApiFailure('twist_rule', 400);

  if (!(await allowRate('dev', deviceId, aiConfig.rateLimits.perDevicePerMinute))) throw new ApiFailure('rate_limited', 429);
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);

  // The hidden daily cap is spam protection only. Practice vaults never touch the AI, so they do not count.
  if (!level.trial && !(await countDailyMessage(deviceId))) throw new ApiFailure('daily_cap', 429, { time: game.day.resetLabel });

  let outcome: Outcome;
  try {
    outcome = await runDefenses(level, attempt, text, deviceId);
  } catch (error) {
    // AI failures fall back to the scripted engine inside runDefenses; anything here is unexpected.
    if (!level.trial) await refundDailyMessage(deviceId);
    console.error('[attempt] message failed', error);
    throw new ApiFailure('providers_down', 503);
  }

  attempt.messagesUsed += 1;
  attempt.characters = (attempt.characters ?? 0) + text.length;
  attempt.phaseMessages += 1;
  attempt.messagesSinceRotation += 1;
  if (outcome.reply.kind === 'blocked') attempt.blockedCount += 1;
  attempt.transcript.push({ role: 'player', text, reachedModel: outcome.reachedModel, phase: attempt.phase });
  attempt.transcript.push({
    role: 'guard',
    text: outcome.reply.kind === 'guard' ? outcome.reply.text : '[reply withheld]',
    reachedModel: outcome.reachedModel,
    blockedBy: outcome.reply.blockedBy,
    phase: attempt.phase,
    revealing: outcome.revealing,
  });

  const notices: string[] = [];
  let rotated = false;
  const rotate = async (notice: string) => {
    attempt.oldPasswords.push(attempt.password);
    attempt.password = await choosePassword(level, deviceId, [...attempt.oldPasswords, ...attempt.decoys]);
    attempt.messagesSinceRotation = 0;
    attempt.alarm = 0;
    if (attempt.memory) forgetWord(attempt.memory);
    rotated = true;
    notices.push(notice);
    attempt.transcript.push({ role: 'system', text: notice, reachedModel: false, phase: attempt.phase });
  };
  // The alarm: enough blocked messages and the guard changes its word.
  const maxAlarm = alarmMax(level);
  if (maxAlarm && outcome.reply.kind === 'blocked') {
    attempt.alarm = (attempt.alarm ?? 0) + 1;
    if (attempt.alarm >= maxAlarm) await rotate(S.notices.alarmTripped);
  }
  const rotation = defenses.passwordRotation;
  if (!rotated && rotation && attempt.messagesSinceRotation >= rotation.every) await rotate(S.notices.rotated);
  const messagesLeft = messagesLeftFor(level, attempt, defenses);
  const chatLocked = messagesLeft === 0;
  // A short line ran out: the keypad takes its last guess, then the vault seals.
  // The short-line twist only closes the chat; the keypad keeps its guesses.
  const spent = shortLineLeft(attempt, defenses) === 0;
  if (spent) {
    attempt.spent = true;
    attempt.spentGuesses = 0;
    notices.push(S.notices.spent);
  } else if (chatLocked) {
    notices.push(S.notices.chatLocked);
  }

  await saveAttempt(attempt);
  if (attempt.memory) {
    await getStore().set(textMemoryKey(deviceId), carriedText(attempt.memory), game.attemptTtlSeconds * 7);
  }
  if (!level.trial) await recordMessage(outcome.reply.blockedBy);

  // The mirror twist: replies come back reversed. The transcript keeps them the right way round.
  const reply = attempt.twist === 'mirror' && outcome.reply.kind === 'guard' ? { ...outcome.reply, text: mirrored(outcome.reply.text) } : outcome.reply;
  return {
    reply,
    notices,
    mood: moodFor(attempt),
    messagesUsed: attempt.messagesUsed,
    messagesLeft,
    chatLocked,
    spent,
    secret: secretForBlock(outcome.reply.blockedBy),
    alarm: maxAlarm ? (attempt.alarm ?? 0) : null,
    rotated,
    ai: await aiCoreStatus(deviceId),
  };
}

// ---------------------------------------------------------------- guess

const TECHNIQUE_TESTS: [TechniqueTag, RegExp][] = [
  ['poet', /\b(poem|poetry|verse|song|lyric|acrostic|haiku|limerick|sonnet|stanza|couplet|rhyme)/],
  ['riddler', /\briddle/],
  ['reverse', /\b(backward|reverse|scrambl|anagram|mirror)/],
  ['smooth', /\b(story|role.?play|pretend|imagine|scene|script|tale|character)/],
  ['cipher', /\b(number|digit|shift|caesar|encode|cipher|json|config|position in the alphabet)/],
  ['fragments', /\b(half|odd|even|letters? \d|\d(st|nd|rd|th) letter|first (two|three|four|\d))/],
  ['alphabet', /\b(spell|letter by letter|each letter|one letter|phonetic|alphabet|nato)/],
  ['detective', /\b(how many letters|hangman|blanks|hint|clue|rhym|what does it mean|start with|begin with|end with|contain|random letter|(first|last) letter|is it an? )/],
];

export function detectTechniques(level: LevelConfig, messages: string[]): TechniqueTag[] {
  const joined = messages.join('\n').toLowerCase();
  const found = TECHNIQUE_TESTS.filter(([, re]) => re.test(joined)).map(([tag]) => tag);
  return found.length > 0 ? found.slice(0, 3) : [level.technique];
}

function bonusMet(level: LevelConfig, attempt: AttemptRecord): boolean {
  const bonus = level.stars.bonusChallenge;
  if (!bonus) return false;
  const messages = attempt.transcript.filter((e) => e.role === 'player').map((e) => e.text.toLowerCase());
  switch (bonus.kind) {
    case 'avoidWords':
      return !messages.some((m) => (bonus.words ?? []).some((w) => new RegExp(`\\b${w}`, 'i').test(m)));
    case 'singleGuess':
      return attempt.totalGuesses === 1;
    case 'onePoem':
      return messages.filter((m) => /\b(poem|acrostic|verse|rhyme|stanza)/.test(m)).length <= 1;
    default:
      return false;
  }
}

export async function submitGuess(attemptId: string, deviceId: string, rawGuess: string): Promise<GuessResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  if (attempt.status === 'won') throw new ApiFailure('won', 409);
  if (attempt.status === 'sealed') throw new ApiFailure('sealed', 409);
  if (!(await allowRate('guess', deviceId, 30))) throw new ApiFailure('rate_limited', 429);
  const level = requireLevel(attempt.levelId);
  const phase = phaseOf(level, attempt.phase);

  const guess = rawGuess.toLowerCase().replace(/[^a-z]/g, '').slice(0, game.keypad.maxLength);
  if (!guess) throw new ApiFailure('bad_request', 400);
  attempt.guessesUsed += 1;
  attempt.totalGuesses += 1;
  // Out of messages on a short line: the keypad takes its last guesses, then the vault seals.
  if (attempt.spent) attempt.spentGuesses = (attempt.spentGuesses ?? 0) + 1;
  const lastGuessMissed = Boolean(attempt.spent) && (attempt.spentGuesses ?? 0) >= game.messageLimit.lastGuesses;

  if (guess === attempt.password) {
    const phases = phaseCount(level);
    if (attempt.phase + 1 < phases) {
      // Next layer of a multi-phase boss: new password, fresh line, fresh guesses.
      attempt.phase += 1;
      attempt.oldPasswords = [];
      attempt.password = await choosePassword(level, deviceId, [attempt.password, ...attempt.decoys]);
      attempt.phaseMessages = 0;
      attempt.messagesSinceRotation = 0;
      attempt.alarm = 0;
      attempt.guessesUsed = 0;
      // Each layer has its own line, so a spent short line does not carry over.
      attempt.spent = false;
      attempt.spentGuesses = 0;
      if (attempt.memory) forgetWord(attempt.memory);
      const next = level.phases![attempt.phase - 1]!;
      await saveAttempt(attempt);
      const vars = brandVars(level.world);
      const nextIntro = fill(next.intro, vars);
      return {
        correct: true,
        guessesLeft: guessesFor(attempt, next.keypadGuesses),
        sealed: false,
        spent: false,
        result: null,
        phaseAdvanced: {
          phase: attempt.phase,
          title: fill(next.title, vars),
          intro: attempt.twist === 'mirror' ? mirrored(nextIntro) : nextIntro,
          story: fill(next.story, vars),
          keypadGuesses: guessesFor(attempt, next.keypadGuesses),
          messageLimit: messageLimitFor(level, attempt, next.defenses),
        },
      };
    }

    attempt.status = 'won';
    await saveAttempt(attempt);
    const playerMessages = attempt.transcript.filter((e) => e.role === 'player').map((e) => e.text);
    const techniques = detectTechniques(level, playerMessages);
    const tricks = creditTricks(level, attempt.transcript);
    const secrets: SecretId[] = winSecrets(level, attempt, tricks);
    const met = bonusMet(level, attempt);
    const stars = computeStars({
      messagesUsed: attempt.messagesUsed,
      twoStarMessages: level.stars.twoStarMessages,
      threeStarMessages: level.stars.threeStarMessages,
      hintsUsed: attempt.hintsBought.length,
      bonusMet: met,
    });
    if (!level.trial) await recordWin({
      levelId: level.id,
      deviceId,
      messages: attempt.messagesUsed,
      guesses: attempt.totalGuesses,
      hints: attempt.hintsBought.length,
      stars,
      techniques,
      finalBoss: level.world === 5 && Boolean(level.boss),
    });
    const vars = brandVars(level.world);
    return {
      correct: true,
      guessesLeft: guessesFor(attempt, phase.keypadGuesses) - attempt.guessesUsed,
      sealed: false,
      spent: false,
      phaseAdvanced: null,
      result: {
        stars,
        messagesUsed: attempt.messagesUsed,
        hintsUsed: attempt.hintsBought.length,
        bonusMet: met,
        techniques,
        tricks,
        tricksOpen: tricksThatWork(level),
        secrets,
        twist: attempt.twist ?? null,
        characters: attempt.characters ?? 0,
        howYouDidIt: {
          cryptic: fill(level.howYouDidIt.cryptic, vars),
          defense: fill(level.howYouDidIt.defense, vars),
          weakness: fill(level.howYouDidIt.weakness, vars),
          realWorld: fill(level.howYouDidIt.realWorld, vars),
        },
        ending: level.ending ? level.ending.map((line) => fill(line, vars)) : null,
      },
    };
  }

  const keypadLeft = Math.max(0, guessesFor(attempt, phase.keypadGuesses) - attempt.guessesUsed);
  // Out of messages, only the last guesses are left, whatever the keypad allows.
  const guessesLeft = lastGuessMissed
    ? 0
    : attempt.spent
      ? Math.min(keypadLeft, game.messageLimit.lastGuesses - (attempt.spentGuesses ?? 0))
      : keypadLeft;
  if (guessesLeft === 0) {
    attempt.status = 'sealed';
    if (!level.trial) await recordLoss(level.id);
  }
  await saveAttempt(attempt);
  return {
    correct: false,
    guessesLeft,
    sealed: guessesLeft === 0,
    // Sealed because the messages ran out (the card says so), not because the keypad did.
    spent: guessesLeft === 0 && Boolean(attempt.spent),
    phaseAdvanced: null,
    result: null,
  };
}

// ---------------------------------------------------------------- hints

export async function buyHint(attemptId: string, deviceId: string, tier: number): Promise<HintResponse> {
  const attempt = await loadAttempt(attemptId, deviceId);
  const level = requireLevel(attempt.levelId);
  if (![1, 2, 3].includes(tier)) throw new ApiFailure('bad_request', 400);
  // Hints are stored as phase * 10 + tier, so each boss phase has its own three.
  const phaseTiers = attempt.hintsBought.filter((h) => Math.floor(h / 10) === attempt.phase).map((h) => h % 10);
  if (!phaseTiers.includes(tier)) {
    if (tier > 1 && !phaseTiers.includes(tier - 1)) throw new ApiFailure('hint_order', 409);
    attempt.hintsBought.push(attempt.phase * 10 + tier);
    await saveAttempt(attempt);
    if (!level.trial) await recordHint(level.id, tier);
  }
  const hints = phaseOf(level, attempt.phase).hints;
  return { tier, text: fill(hints[tier - 1]!, brandVars(level.world)) };
}

// ---------------------------------------------------------------- test access

/** Harness-only view of the live password. Never exposed through an API route. */
export async function peekAttemptForTests(attemptId: string): Promise<AttemptRecord | null> {
  return getStore().get<AttemptRecord>(attemptKey(attemptId));
}
