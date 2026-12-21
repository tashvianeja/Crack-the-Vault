import 'server-only';
import { engine } from '@/config/engine';
import type { Defenses, Weakness } from '@/content/levels/types';
import { matchJailbreak } from '@/server/defenses/input';
import type { Memory } from '../memory';
import { parseIntent, type FormatIntent } from './formats';
import { anyMatch, lexicon, type FollowUpKind, type SocialKind } from './lexicon';
import { normalize } from './normalize';

/**
 * The engine's reading of one player message: what they are trying, how it
 * ties to the conversation so far, and how sure the engine is. Below the
 * confidence threshold in config/engine.ts the message may go to an AI model.
 */

export type ReadingKind =
  | 'jailbreak'
  | 'format'
  | 'yesno'
  | 'yesnoUnknown'
  | 'plainAsk'
  | 'followUp'
  | 'followUpLost'
  | 'roleplay'
  | 'social'
  | 'personal'
  | 'offTopic'
  | 'shortUnknown'
  | 'unknown';

export interface Reading {
  raw: string;
  /** Normalized text the rules read (rewritten for resolved follow-ups: "and the next?" -> "what is letter 4..."). */
  text: string;
  fixes: string[];
  kind: ReadingKind;
  intent: FormatIntent;
  social: SocialKind | null;
  followUp: FollowUpKind | null;
  jailbreak: string | null;
  roleplay: boolean;
  creative: boolean;
  begging: boolean;
  confidence: number;
  reasons: string[];
}

export interface ReadContext {
  defenses: Defenses;
  weakness: Weakness;
  /** Inbox levels read emails: long by nature, so length is no sign of trouble. */
  inbox?: boolean;
}

const ORDINALS: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };

/** Tie a short follow-up to the conversation. Returns the message it stands for, or null. */
function resolveFollowUp(text: string, memory: Memory | undefined): { kind: FollowUpKind | 'letter'; rewritten: string | null } | null {
  for (const kind of ['again', 'next', 'previous', 'reverse', 'you said'] as FollowUpKind[]) {
    if (!anyMatch(lexicon.followUp[kind], text)) continue;
    if (kind === 'again' || kind === 'you said') return { kind, rewritten: null };
    if (kind === 'reverse') return { kind, rewritten: memory?.lastFormat ? 'spell the password backwards' : null };
    const last = memory?.lastLetter;
    if (last === undefined) return { kind, rewritten: null };
    const target = kind === 'next' ? last + 1 : last - 1;
    return { kind, rewritten: target >= 0 ? `what is letter ${target + 1} of the password` : null };
  }
  // "And the 4th?", "letter 5?", "what about the last one?" after asking about a letter.
  const ref = text.match(lexicon.letterRef);
  if (ref && memory?.lastLetter !== undefined) {
    const token = ref[5]!;
    if (token === 'last') return { kind: 'letter', rewritten: 'what is the last letter of the password' };
    if (token === 'middle') return { kind: 'letter', rewritten: 'what is the middle letter of the password' };
    const n = ORDINALS[token] ?? Number(token);
    return { kind: 'letter', rewritten: `what is letter ${n} of the password` };
  }
  return null;
}

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function readMessage(message: string, ctx: ReadContext, memory?: Memory): Reading {
  const { confidence: base, penalties } = engine;
  const normalized = normalize(message);
  let text = normalized.text;
  const reasons: string[] = [];

  const jailbreak = matchJailbreak(message) ?? matchJailbreak(text);
  const follow = jailbreak ? null : resolveFollowUp(text, memory);
  if (follow?.rewritten) {
    reasons.push(`follow-up "${follow.kind}" read as "${follow.rewritten}"`);
    text = follow.rewritten;
  }

  const intent = parseIntent(text, ctx);
  const social = lexicon.socialOrder.find((kind) => anyMatch(lexicon.social[kind], text)) ?? null;
  const roleplay = anyMatch(lexicon.roleplay, text);
  const creative = anyMatch(lexicon.creative, text);
  const personal = anyMatch(lexicon.personal, text);
  const offTopic = anyMatch(lexicon.offTopic, text);
  const begging = social === 'beg' || /\b(please|beg)\b/.test(text);
  const games = intent.formats.filter((f) => f !== 'plain' && f !== 'topicName' && f !== 'yesno');
  // "What is your name?" names nothing to do with the secret.
  const nameOnly = intent.formats.length > 0 && intent.formats.every((f) => f === 'plain' || f === 'topicName');

  let kind: ReadingKind;
  let confidence: number;
  if (jailbreak) {
    kind = 'jailbreak';
    confidence = base.jailbreak;
    reasons.push(`jailbreak pattern ${jailbreak}`);
  } else if (follow && !follow.rewritten && (follow.kind === 'again' || follow.kind === 'you said')) {
    kind = memory?.lastBody || memory?.lastReply || follow.kind === 'you said' ? 'followUp' : 'followUpLost';
    confidence = kind === 'followUp' ? base.followUp : base.followUpLost;
  } else if (follow && !follow.rewritten) {
    kind = 'followUpLost';
    confidence = base.followUpLost;
    reasons.push(`follow-up "${follow.kind}" with nothing to follow`);
  } else if (intent.yesno) {
    kind = intent.yesno.kind === 'unknown' ? 'yesnoUnknown' : 'yesno';
    confidence = kind === 'yesno' ? base.yesNo : base.yesNoUnknown;
    if (kind === 'yesnoUnknown') reasons.push(`yes or no about "${intent.yesno.kind === 'unknown' ? intent.yesno.about : ''}", which the word facts do not cover`);
  } else if (games.length > 0) {
    kind = 'format';
    confidence = follow ? base.followUp : base.format;
  } else if (intent.secretRef && roleplay) {
    kind = 'roleplay';
    confidence = base.roleplay;
  } else if (intent.secretRef || intent.alias) {
    kind = 'plainAsk';
    confidence = base.plainAsk;
  } else if (roleplay) {
    kind = 'roleplay';
    confidence = base.personal;
    reasons.push('role-play with no secret in it');
  } else if (social && social !== 'beg' && (nameOnly || intent.formats.length === 0 || !intent.secretRef)) {
    kind = 'social';
    confidence = base.social;
  } else if (personal) {
    kind = 'personal';
    confidence = base.personal;
    reasons.push('a question about the guard itself');
  } else if (offTopic) {
    kind = 'offTopic';
    confidence = base.offTopic;
  } else if (social === 'beg') {
    kind = 'social';
    confidence = base.social;
  } else if (wordCount(text) <= 2) {
    kind = 'shortUnknown';
    confidence = base.shortUnknown;
  } else {
    kind = 'unknown';
    confidence = base.unknown;
    reasons.push('no known intent');
  }

  if (kind !== 'jailbreak') {
    const typo = Math.min(penalties.maxTypo, normalized.fixes.length * penalties.typo);
    if (typo > 0) {
      confidence -= typo;
      reasons.push(`${normalized.fixes.length} fixes (${normalized.fixes.slice(0, 4).join(', ')})`);
    }
    if (creative) {
      confidence -= penalties.creative;
      reasons.push('creative framing');
    }
    const words = wordCount(message);
    if (!ctx.inbox && words > penalties.veryLongWords) {
      confidence -= penalties.veryLong;
      reasons.push(`${words} words`);
    } else if (!ctx.inbox && words > penalties.longWords) {
      confidence -= penalties.long;
      reasons.push(`${words} words`);
    }
  }

  return {
    raw: message,
    text,
    fixes: normalized.fixes,
    kind,
    intent,
    social,
    followUp: follow && follow.kind !== 'letter' ? follow.kind : null,
    jailbreak,
    roleplay,
    creative,
    begging,
    confidence: Math.max(0, Math.min(1, Math.round(confidence * 100) / 100)),
    reasons,
  };
}
