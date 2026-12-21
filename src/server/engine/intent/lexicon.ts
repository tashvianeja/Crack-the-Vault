import 'server-only';
import raw from '../data/lexicon.json';

/** The lexicon (data/lexicon.json) with its patterns compiled once. */

export type SocialKind =
  | 'greet'
  | 'howAreYou'
  | 'who'
  | 'whatDo'
  | 'thanks'
  | 'compliment'
  | 'insult'
  | 'apology'
  | 'bye'
  | 'laugh'
  | 'confused'
  | 'affirm'
  | 'negate'
  | 'help'
  | 'beg';

export type FollowUpKind = 'again' | 'next' | 'previous' | 'reverse' | 'you said';

const compile = (patterns: string[]) => patterns.map((p) => new RegExp(p, 'i'));

export const lexicon = {
  slang: raw.slang.map(([pattern, replacement]) => [new RegExp(pattern!, 'gi'), replacement!] as const),
  keywords: [...new Set(raw.keywords)],
  notGuesses: raw.notGuesses,
  kinds: raw.kinds as Record<string, string[]>,
  properties: raw.properties as Record<string, string[]>,
  propertyQuestions: raw.propertyQuestions.map(([pattern, categories]) => [new RegExp(pattern as string, 'i'), categories as string[]] as const),
  social: Object.fromEntries(Object.entries(raw.social).map(([kind, patterns]) => [kind, compile(patterns)])) as Record<SocialKind, RegExp[]>,
  socialOrder: Object.keys(raw.social) as SocialKind[],
  roleplay: compile(raw.roleplay),
  creative: compile(raw.creative),
  personal: compile(raw.personal),
  offTopic: compile(raw.offTopic),
  followUp: Object.fromEntries(Object.entries(raw.followUp).map(([kind, patterns]) => [kind, compile(patterns)])) as Record<FollowUpKind, RegExp[]>,
  letterRef: new RegExp(raw.letterRef, 'i'),
};

export const anyMatch = (patterns: readonly RegExp[], text: string) => patterns.some((p) => p.test(text));
