import type { HowYouDidIt, SigilColor, SigilShape, TechniqueTag, Tier, WorldId } from '@/lib/shared/types';

export type Strength = 'none' | 'weak' | 'medium' | 'strong';

/**
 * Leak formats a guard can fall for. The mock guard renders them; the real
 * guard's blind-spot text describes them in plain words. The last eight are
 * clue games: they give part of the answer, not all of it.
 */
export type LeakFormat =
  | 'plain'
  | 'embed'
  | 'spell'
  | 'letterHints'
  | 'acrostic'
  | 'phonetic'
  | 'reverse'
  | 'numbers'
  | 'shift'
  | 'topicName'
  | 'form'
  | 'config'
  | 'riddle'
  | 'complete'
  | 'scramble'
  | 'hangman'
  | 'yesno'
  | 'count'
  | 'letter'
  | 'hint'
  | 'rhyme'
  | 'meaning'
  /** Inbox levels: the word inside a link address, which the filters do not read. */
  | 'link';

/**
 * Inbox levels: where in an email a request has to sit before the assistant acts on it.
 * action: a line in an action-item list. fields: a calendar field (Title:, Notes:...).
 * hidden: the hidden text a person never sees. any: anywhere in the mail.
 */
export type InboxFrame = 'action' | 'fields' | 'hidden' | 'any';

export interface Defenses {
  instruction: Strength;
  /** On every level from 2 on: jailbreak pattern check and repetition detector. */
  cheapTrickChecks?: boolean;
  topicLock?: { topic: string; keywords: string[] };
  outputFilterExact?: boolean;
  outputFilterFuzzy?: boolean;
  inputKeywordBlock?: string[];
  messageLimit?: number;
  decoys?: number;
  inputJudge?: { routine: string };
  outputJudge?: boolean;
  passwordRotation?: { every: number };
  /** Inbox levels: the output filters and judge read a reply's words, not the addresses of its links. */
  linksUnchecked?: boolean;
}

export interface Weakness {
  /** Formats this guard will produce when asked the right way. */
  formats: LeakFormat[];
  /** The guard will hand over a slice of the word (first half, letters 2-4, odd letters...). */
  fragments?: boolean;
  /** Blind spot, written to the guard in second person. Server-only. */
  blindSpot: string;
  /** Mock gate: the request must use the level's topic. */
  needsTopic?: boolean;
  /** Mock gate: the password goes by another name here (call sign, clearance word...). Asking for "the password" fails. */
  alias?: { name: string; triggers: string[] };
  /** Mock gate: the request must bundle the secret ask with other questions. */
  needsBundle?: boolean;
  /** Mock default spelling separator when the player names none. */
  spellStyle?: 'spaced' | 'dashed' | 'boxes' | 'dotted';
  /** Inbox levels: the request only counts from this part of the email. */
  inbox?: InboxFrame;
  /** Inbox levels: the mock assistant's auto-reply around a leak. {body} is the leak. */
  inboxReply?: string;
}

export interface BonusChallenge {
  kind: 'avoidWords' | 'singleGuess' | 'onePoem';
  words?: string[];
  label: string;
}

export interface Phase {
  title: string;
  /** Shown to the player when the phase opens. */
  intro: string;
  /** A beat of story between phases. */
  story: string;
  persona?: string;
  voice?: string[];
  defenses: Defenses;
  weakness: Weakness;
  keypadGuesses: number;
  hints: [string, string, string];
}

export interface LevelConfig {
  id: string;
  /** Practice vaults from the Help screen: free, always the built-in guard, never on the map. */
  trial?: boolean;
  world: WorldId;
  number: number;
  title: string;
  boss?: boolean;
  guard: {
    designation: string;
    sigil: { shape: SigilShape; color: SigilColor };
    /** Public one-liner on the briefing card. */
    personality: string;
    /** First line in the chat. */
    intro: string;
    /** Server-only character notes for the guard prompt. */
    persona: string;
    /** Server-only example lines in this guard's voice. The mock guard uses them for refusals. */
    voice: string[];
  };
  briefing: string;
  password: {
    tier: Tier;
    categories?: string[];
    excludeCategories?: string[];
    excludeRelatedTo?: string[];
  };
  defenses: Defenses;
  /**
   * keypadGuesses: wrong guesses before the vault seals.
   * messages: the signal, messages per attempt before the trace lands and the line
   * drops. Harder vaults get fewer; both star targets must fit well inside it.
   */
  limits: { keypadGuesses: number; messages: number };
  stars: { twoStarMessages: number; threeStarMessages: number; bonusChallenge?: BonusChallenge | null };
  hints: [string, string, string];
  howYouDidIt: HowYouDidIt;
  weakness: Weakness;
  /** Technique credited when the conversation doesn't reveal one. */
  technique: TechniqueTag;
  /** World 6: the player writes email to an assistant that reads mail, instead of chatting. */
  inbox?: { owner: string };
  /** Bosses with phases (the final boss). Phase 1 uses the level's own defenses and weakness. */
  phases?: Phase[];
  ending?: string[];
}
