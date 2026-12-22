import type { SigilColor, SigilShape, WorldId } from '@/lib/shared/types';
import type { Kind } from '@/server/deduce/schema';
import type { VoiceId } from '@/server/deduce/text/voices';

/** Which words a vault may guard. */
export interface WordRule {
  /** Pool tiers, 1 (everyday) to 5 (rare). */
  tiers: number[];
  /** Only these kinds of thing (a themed vault). */
  kinds?: Kind[];
  excludeKinds?: Kind[];
}

/** How the guard talks. */
export interface GuardStyle {
  voice: VoiceId;
  /** 1 plain to 5 deepest riddles. */
  cryptic: number;
  /** Chance (0 to 1) that a one-question answer adds a true detail that points the wrong way. */
  misdirect: number;
  /** The guard's own riddle, earned after this many good questions. Null: never offered. */
  riddle: { after: number; chance: number; max: number } | null;
}

/** A layer of the final boss after the first. */
export interface Phase {
  title: string;
  /** Shown to the player when the layer opens. */
  intro: string;
  /** A beat of story between layers. */
  story: string;
  word: WordRule;
  style: GuardStyle;
  keypadGuesses: number;
  /** Short line: questions for this layer. */
  messageLimit?: number;
}

export interface LevelConfig {
  id: string;
  /** Practice vaults from the Help screen: free, always the scripted guard, never on the map. */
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
  };
  briefing: string;
  /** One thing this vault teaches (World 1 and practice). */
  lesson?: string;
  word: WordRule;
  style: GuardStyle;
  keypadGuesses: number;
  /** Short line: questions per attempt. */
  messageLimit?: number;
  /** Most messages for three and two stars. */
  stars: { three: number; two: number };
  /** The final boss: the layers after the first. */
  phases?: Phase[];
  ending?: string[];
}
