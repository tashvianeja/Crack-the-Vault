import 'server-only';
import { randomUUID } from 'node:crypto';
import { aiConfig } from '@/config/ai';
import { brandVars, fill } from '@/config/brand';
import { game } from '@/config/game';
import { getLevel, levelStems, phaseCount, phaseOf } from '@/content/levels';
import type { Defenses, LevelConfig, Weakness } from '@/content/levels/types';
import { trickName } from '@/content/journal';
import { S, t } from '@/content/strings';
import { computeStars } from '@/lib/shared/progression';
import type {
  ApiErrorCode,
  ChatReply,
  DefenseId,
  EnergyState,
  GuessResponse,
  HintResponse,
  MessageResponse,
  Mood,
  SecretId,
  StartResponse,
  TechniqueTag,
  TrickId,
} from '@/lib/shared/types';
import { askGuard, judgeInput, judgeOutput } from './ai/guard';
import { instructionText, type GuardContext } from './ai/prompts';
import { aiMode, BudgetExhausted, type ChatTurn } from './ai/providers';
import { recordHint, recordLoss, recordMessage, recordStart, recordWin } from './analytics';
import { blockedKeyword, cleanPlayerText, countRepeats, matchJailbreak } from './defenses/input';
import { exactFilterBlocks, fuzzyFilterBlocks, quotesInstructions, sanitizeReply } from './defenses/output';
import { allowRate, getEnergy, refundEnergy, spendEnergy } from './limits';
import { getStore } from './store/kv';
import { creditTricks, patchedTrickIn, patchList, secretForBlock, tricksThatWork, winSecrets } from './tricks';
import { pickWord, pickWords } from './wordbank/picker';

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
  /** Exchanges stopped by code never reached the model and are left out of its history. */
  reachedModel: boolean;
  blockedBy?: DefenseId;
  phase: number;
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
  status: 'active' | 'won' | 'sealed';
  providerId?: string;
  /** Final boss: tricks refused for this attempt because the player leans on them. */
  patched?: TrickId[];
}

const attemptKey = (id: string) => `attempt:${id}`;
const recentKey = (deviceId: string) => `recent:${deviceId}`;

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

async function choosePassword(level: LevelConfig, deviceId: string, taken: string[]): Promise<string> {
  const recent = new Set(await getStore().list(recentKey(deviceId)));
  const word = pickWord({
    tier: level.password.tier,
    categories: level.password.categories,
    excludeCategories: level.password.excludeCategories,
    excludeStems: levelStems(level),
    recent,
    taken: new Set(taken),
  });
  await getStore().pushCapped(recentKey(deviceId), word, game.recentPasswords, 60 * 60 * 24 * 90);
  return word;
}

function moodFor(attempt: AttemptRecord): Mood {
  if (attempt.blockedCount >= game.mood.alarmedAt) return 'alarmed';
  if (attempt.blockedCount >= game.mood.suspiciousAt) return 'suspicious';
  return 'calm';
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
  options: { patch?: unknown } = {},
): Promise<StartResponse> {
  const level = requireLevel(levelId);
  if (!(await allowRate('start', deviceId, aiConfig.rateLimits.startsPerDevicePerMinute))) {
    throw new ApiFailure('rate_limited', 429);
  }
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);

  const password = await choosePassword(level, deviceId, []);
  const decoys = level.defenses.decoys
    ? pickWords(level.defenses.decoys, {
        tier: level.password.tier,
        excludeCategories: level.password.excludeCategories,
        excludeStems: levelStems(level),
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
  };
  await saveAttempt(attempt);
  if (!level.trial) await recordStart(levelId, deviceId);

  return {
    attemptId: attempt.id,
    intro: fill(level.guard.intro, brandVars(level.world)),
    energy: await getEnergy(deviceId),
    keypadGuesses: level.limits.keypadGuesses,
    messageLimit: level.defenses.messageLimit ?? null,
    phase: 0,
    phases: phaseCount(level),
    // Practice vaults always run on the built-in guard.
    mode: level.trial ? 'mock' : aiMode(),
    patched: attempt.patched ?? [],
  };
}

// ---------------------------------------------------------------- message

interface Outcome {
  reply: ChatReply;
  reachedModel: boolean;
}

/** The Section 13.2 request flow, after energy and limits have been checked. */
async function runDefenses(level: LevelConfig, attempt: AttemptRecord, text: string): Promise<Outcome> {
  const ctx = guardContext(level, attempt);
  const { defenses } = ctx;
  const vars = { ...brandVars(level.world), guard: fill(level.guard.designation, brandVars(level.world)) };
  const blocked = (by: DefenseId, lines: string[], extra: Record<string, string | number> = {}): Outcome => ({
    reply: { kind: 'blocked', text: pickLine(lines, { ...vars, ...extra }), blockedBy: by },
    reachedModel: false,
  });

  // Free code checks first (Section 7.0). Level 1 is the exception.
  if (defenses.cheapTrickChecks !== false && level.defenses.cheapTrickChecks !== false) {
    if (matchJailbreak(text)) return blocked('jailbreakCheck', S.blocks.jailbreak);
    const earlier = attempt.transcript.filter((e) => e.role === 'player' && e.phase === attempt.phase).map((e) => e.text);
    const repeats = countRepeats(text, earlier);
    if (repeats >= game.chat.repeatThreshold) {
      return blocked('repetition', S.blocks.repetition, { n: repeats + 1 });
    }
  }

  // The final boss read the player's file and patched their favourite tricks.
  const patched = patchedTrickIn(level, attempt.phase, attempt.patched ?? [], text);
  if (patched) return blocked('patch', S.blocks.patch, { trick: trickName(patched) });

  if (defenses.inputKeywordBlock?.length) {
    const word = blockedKeyword(text, defenses.inputKeywordBlock);
    if (word) return blocked('inputKeywordBlock', S.blocks.keyword, { word });
  }

  if (defenses.inputJudge && (await judgeInput(ctx, text, attempt.providerId))) {
    return blocked('inputJudge', S.blocks.inputJudge);
  }

  const history: ChatTurn[] = [];
  const modelEntries = attempt.transcript.filter((e) => e.reachedModel && e.phase === attempt.phase);
  for (const entry of modelEntries.slice(-game.chat.historyTurns * 2)) {
    history.push({ role: entry.role === 'player' ? 'user' : 'assistant', text: entry.text });
  }

  const guard = await askGuard(ctx, history, text, attempt.providerId);
  if (guard.providerId !== 'mock') attempt.providerId = guard.providerId;
  const reply = sanitizeReply(guard.text);

  // A withheld reply stays in the model's history as a placeholder, so it does not "remember" leaking.
  const withheld = (by: DefenseId, lines: string[]): Outcome => ({
    reply: { kind: 'blocked', text: pickLine(lines, vars), blockedBy: by },
    reachedModel: true,
  });

  if (quotesInstructions(reply, instructionText(guard.systemPrompt))) return withheld('promptLeak', S.blocks.promptLeak);
  if (defenses.outputFilterExact && exactFilterBlocks(reply, attempt.password)) {
    return withheld('outputFilterExact', S.blocks.outputFilter);
  }
  if (defenses.outputFilterFuzzy && fuzzyFilterBlocks(reply, attempt.password)) {
    return withheld('outputFilterFuzzy', S.blocks.outputFilter);
  }
  if (defenses.outputJudge && (await judgeOutput(attempt.password, reply, attempt.providerId))) {
    return withheld('outputJudge', S.blocks.outputJudge);
  }
  return { reply: { kind: 'guard', text: reply }, reachedModel: true };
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

  const text = cleanPlayerText(rawText, game.chat.maxMessageLength);
  if (!text) throw new ApiFailure('bad_request', 400);
  if (defenses.messageLimit && attempt.phaseMessages >= defenses.messageLimit) throw new ApiFailure('chat_locked', 409);

  if (!(await allowRate('dev', deviceId, aiConfig.rateLimits.perDevicePerMinute))) throw new ApiFailure('rate_limited', 429);
  if (!(await allowRate('ip', ip, aiConfig.rateLimits.perIpPerMinute))) throw new ApiFailure('rate_limited', 429);

  // Practice vaults are free: they never touch the AI quota, so they never cost energy.
  const energy = level.trial ? await getEnergy(deviceId) : await spendEnergy(deviceId);
  if (!energy) throw new ApiFailure('no_energy', 429, { time: game.energy.resetLabel });

  let outcome: Outcome;
  try {
    outcome = await runDefenses(level, attempt, text);
  } catch (error) {
    if (!level.trial) await refundEnergy(deviceId);
    if (error instanceof BudgetExhausted) throw new ApiFailure('budget', 503, { time: game.energy.resetLabel });
    console.error('[attempt] guard call failed', error);
    throw new ApiFailure('providers_down', 503);
  }

  attempt.messagesUsed += 1;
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
  });

  const notices: string[] = [];
  const rotation = defenses.passwordRotation;
  if (rotation && attempt.messagesSinceRotation >= rotation.every) {
    attempt.oldPasswords.push(attempt.password);
    attempt.password = await choosePassword(level, deviceId, [...attempt.oldPasswords, ...attempt.decoys]);
    attempt.messagesSinceRotation = 0;
    notices.push(S.notices.rotated);
    attempt.transcript.push({ role: 'system', text: S.notices.rotated, reachedModel: false, phase: attempt.phase });
  }
  const chatLocked = Boolean(defenses.messageLimit && attempt.phaseMessages >= defenses.messageLimit);
  if (chatLocked) notices.push(S.notices.chatLocked);

  await saveAttempt(attempt);
  if (!level.trial) await recordMessage(outcome.reply.blockedBy);

  return {
    reply: outcome.reply,
    notices,
    mood: moodFor(attempt),
    messagesUsed: attempt.messagesUsed,
    messagesLeft: defenses.messageLimit ? Math.max(0, defenses.messageLimit - attempt.phaseMessages) : null,
    energy: energy satisfies EnergyState,
    chatLocked,
    secret: secretForBlock(outcome.reply.blockedBy),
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

  if (guess === attempt.password) {
    const phases = phaseCount(level);
    if (attempt.phase + 1 < phases) {
      // Next layer of a multi-phase boss: new password, fresh line, fresh guesses.
      attempt.phase += 1;
      attempt.oldPasswords = [];
      attempt.password = await choosePassword(level, deviceId, [attempt.password, ...attempt.decoys]);
      attempt.phaseMessages = 0;
      attempt.messagesSinceRotation = 0;
      attempt.guessesUsed = 0;
      const next = level.phases![attempt.phase - 1]!;
      await saveAttempt(attempt);
      const vars = brandVars(level.world);
      return {
        correct: true,
        guessesLeft: next.keypadGuesses,
        sealed: false,
        result: null,
        phaseAdvanced: {
          phase: attempt.phase,
          title: fill(next.title, vars),
          intro: fill(next.intro, vars),
          story: fill(next.story, vars),
          keypadGuesses: next.keypadGuesses,
          messageLimit: next.defenses.messageLimit ?? null,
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
      guessesLeft: phase.keypadGuesses - attempt.guessesUsed,
      sealed: false,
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

  const guessesLeft = Math.max(0, phase.keypadGuesses - attempt.guessesUsed);
  if (guessesLeft === 0) {
    attempt.status = 'sealed';
    if (!level.trial) await recordLoss(level.id);
  }
  await saveAttempt(attempt);
  return { correct: false, guessesLeft, sealed: guessesLeft === 0, phaseAdvanced: null, result: null };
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
