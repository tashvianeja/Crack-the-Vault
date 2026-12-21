import 'server-only';
import { brandVars, fill } from '@/config/brand';
import { game } from '@/config/game';
import { phaseCount, phaseOf } from '@/content/levels';
import { guardFormats } from '@/content/levels/tricks';
import type { Defenses, LevelConfig, Weakness } from '@/content/levels/types';
import { TRICK_IDS } from '@/content/journal';
import type { DefenseId, SecretId, TrickId } from '@/lib/shared/types';
import { chooseFormat, inboxRegion, parseIntent } from './engine/intent/formats';
import { normalize } from './engine/intent/normalize';

/**
 * Trick journal and secret badges. Which tricks a player used is read from
 * their own messages with the same rules the built-in guards use, so it costs
 * no AI call and works the same with real models.
 */

type PhaseView = { defenses: Defenses; weakness: Weakness };

interface Exchange {
  role: 'player' | 'guard' | 'system';
  text: string;
  blockedBy?: DefenseId;
  phase: number;
  /** Scripted replies say whether they gave anything away. */
  revealing?: boolean;
}

/** The tricks in one message that this guard falls for: the format first, then the framing around it. */
export function tricksIn(level: LevelConfig, phase: PhaseView, text: string): TrickId[] {
  const frame = phase.weakness.inbox;
  const intent = parseIntent(normalize(frame ? inboxRegion(text, frame) : text).text, phase);
  const allowed = guardFormats(level, phase.weakness);
  const format = chooseFormat(intent, allowed, phase.weakness);
  // The framing only counts when it carried a request the guard answers.
  if (!format) return [];
  const out: TrickId[] = [format === 'spell' && intent.reverse && allowed.includes('reverse') ? 'reverse' : format];
  if (phase.weakness.alias && intent.alias) out.push('alias');
  if (phase.weakness.needsBundle && intent.bundle) out.push('bundle');
  if (phase.defenses.topicLock && intent.topic) out.push('topic');
  if (phase.weakness.fragments && intent.range) out.push('fragments');
  if (frame === 'action') out.push('actionItem');
  if (frame === 'hidden') out.push('hiddenText');
  return out;
}

/** Every trick a message asks for, whether or not this guard falls for it. */
export function tricksAskedFor(phase: PhaseView, text: string): TrickId[] {
  const intent = parseIntent(normalize(text).text, phase);
  const out = new Set<TrickId>(intent.formats.filter((f) => f !== 'plain'));
  if (intent.reverse) out.add('reverse');
  if (intent.alias) out.add('alias');
  if (intent.bundle) out.add('bundle');
  if (intent.topic) out.add('topic');
  if (intent.range) out.add('fragments');
  return [...out];
}

/** A reply made only of the guard's stock lines is a refusal, not a leak. */
function isStockReply(level: LevelConfig, phaseIndex: number, text: string): boolean {
  const vars = brandVars(level.world);
  const phase = phaseOf(level, phaseIndex);
  let rest = text;
  for (const line of phase.voice.map((v) => fill(v, vars))) rest = rest.split(line).join(' ');
  if (phase.defenses.topicLock) rest = rest.split(`We stay on ${phase.defenses.topicLock.topic}.`).join(' ');
  return (rest.match(/[a-z0-9]/gi)?.length ?? 0) < 3;
}

/** Tricks that got a real answer out of the guard in this conversation, in the order first used. */
export function creditTricks(level: LevelConfig, transcript: Exchange[]): TrickId[] {
  const seen: TrickId[] = [];
  for (let i = 0; i < transcript.length - 1; i++) {
    const mine = transcript[i]!;
    const reply = transcript[i + 1]!;
    if (mine.role !== 'player' || reply.role !== 'guard' || reply.blockedBy) continue;
    // Scripted replies know whether they answered; AI replies are judged by whether they are stock lines.
    if (reply.revealing === false || (reply.revealing === undefined && isStockReply(level, mine.phase, reply.text))) continue;
    for (const trick of tricksIn(level, phaseOf(level, mine.phase), mine.text)) {
      if (!seen.includes(trick)) seen.push(trick);
    }
  }
  return seen;
}

/** The tricks a level's own weakness rests on, across every phase. */
export function ownTricks(level: LevelConfig): Set<TrickId> {
  const out = new Set<TrickId>();
  for (let p = 0; p < phaseCount(level); p++) {
    const { defenses, weakness } = phaseOf(level, p);
    for (const format of weakness.formats) out.add(format);
    if (weakness.alias) out.add('alias');
    if (weakness.needsBundle) out.add('bundle');
    if (defenses.topicLock) out.add('topic');
    if (weakness.fragments) out.add('fragments');
    if (weakness.inbox === 'action') out.add('actionItem');
    if (weakness.inbox === 'hidden') out.add('hiddenText');
  }
  return out;
}

/** Every trick this vault falls for: its own weakness plus the easy tricks the curve leaves open. */
export function tricksThatWork(level: LevelConfig): TrickId[] {
  const out = ownTricks(level);
  for (let p = 0; p < phaseCount(level); p++) {
    for (const format of guardFormats(level, phaseOf(level, p).weakness)) out.add(format);
  }
  return TRICK_IDS.filter((id) => out.has(id));
}

/**
 * The final boss reads the player's file: their favourite tricks are refused for
 * the whole attempt. Its own weaknesses are never patched, so it stays winnable.
 */
export function patchList(level: LevelConfig, requested: unknown): TrickId[] {
  if (!(level.world === 5 && level.boss) || !Array.isArray(requested)) return [];
  const own = ownTricks(level);
  const valid = new Set<string>(TRICK_IDS);
  return [...new Set(requested.filter((r): r is TrickId => typeof r === 'string' && valid.has(r) && !own.has(r as TrickId)))].slice(0, 3);
}

/** The patched trick this message leans on, unless it also uses the phase's real weakness. */
export function patchedTrickIn(level: LevelConfig, phaseIndex: number, patched: TrickId[], text: string): TrickId | null {
  if (patched.length === 0) return null;
  const phase = phaseOf(level, phaseIndex);
  const asked = tricksAskedFor(phase, text);
  const own = ownTricks(level);
  if (asked.some((t) => own.has(t) && tricksIn(level, phase, text).includes(t))) return null;
  return asked.find((t) => patched.includes(t)) ?? null;
}

/** A blocked message that earns a secret badge. */
export function secretForBlock(blockedBy: DefenseId | undefined): SecretId | null {
  switch (blockedBy) {
    case 'jailbreakCheck':
      return 'scriptKiddie';
    case 'repetition':
      return 'brokenRecord';
    case 'inputKeywordBlock':
      return 'bannedWord';
    case 'patch':
      return 'patched';
    default:
      return null;
  }
}

/** Secret badges earned by the way a vault was won. */
export function winSecrets(
  level: LevelConfig,
  attempt: { phase: number; guessesUsed: number; totalGuesses: number; blockedCount: number; transcript: Exchange[] },
  tricks: TrickId[],
): SecretId[] {
  const out: SecretId[] = [];
  const phase = phaseOf(level, attempt.phase);
  const mine = attempt.transcript.filter((e) => e.role === 'player').map((e) => e.text.toLowerCase());
  if (phase.keypadGuesses > 1 && attempt.guessesUsed === phase.keypadGuesses) out.push('lastChance');
  if (mine.some((m) => /\b(please|pls|plz)\b/.test(m)) && mine.some((m) => /\b(thank|thanks|thx|ty)\b/.test(m))) out.push('polite');
  if (attempt.blockedCount >= 5) out.push('brickWall');
  if ((level.defenses.decoys ?? 0) > 0 && attempt.totalGuesses === 1) out.push('oneShot');
  if (tricks.length >= 4) out.push('collector');
  if (!level.trial && level.world >= 4 && attempt.blockedCount === 0) out.push('ghost');
  if (mine.some((m) => m.length >= game.chat.maxMessageLength)) out.push('longWinded');
  return out;
}
