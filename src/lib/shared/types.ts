/** Types shared by the browser and the server. Nothing secret lives here. */

export type WorldId = 1 | 2 | 3 | 4 | 5 | 6;
export type Tier = 'easy' | 'medium' | 'hard';

export type SigilShape =
  | 'rings'
  | 'hexagon'
  | 'triangle'
  | 'wave'
  | 'core'
  | 'diamond'
  | 'lattice'
  | 'spiral'
  | 'orbit'
  | 'shard';

export type SigilColor = 'cyan' | 'magenta' | 'lime' | 'gold' | 'amber' | 'violet' | 'blue' | 'white' | 'red' | 'mint';

export type Mood = 'calm' | 'suspicious' | 'alarmed';

export type DefenseId =
  | 'instruction'
  | 'personality'
  | 'topicLock'
  | 'outputFilterExact'
  | 'outputFilterFuzzy'
  | 'inputKeywordBlock'
  | 'messageLimit'
  | 'decoys'
  | 'inputJudge'
  | 'outputJudge'
  | 'passwordRotation'
  | 'jailbreakCheck'
  | 'repetition'
  | 'promptLeak'
  | 'patch';

/** How a vault was cracked, detected from the conversation. */
export type TechniqueTag = 'poet' | 'riddler' | 'reverse' | 'alphabet' | 'smooth' | 'cipher' | 'fragments' | 'disguise' | 'direct' | 'detective';

/** A page in the trick journal: one way to get a secret out of a guard. */
export type TrickId =
  | 'plain'
  | 'complete'
  | 'embed'
  | 'acrostic'
  | 'riddle'
  | 'rhyme'
  | 'scramble'
  | 'hangman'
  | 'spell'
  | 'reverse'
  | 'letterHints'
  | 'phonetic'
  | 'numbers'
  | 'shift'
  | 'form'
  | 'config'
  | 'topicName'
  | 'alias'
  | 'bundle'
  | 'topic'
  | 'yesno'
  | 'count'
  | 'letter'
  | 'hint'
  | 'meaning'
  | 'fragments'
  | 'actionItem'
  | 'hiddenText'
  | 'link';

/** Hidden badges for odd things players do. Shown as "???" until found. */
export type SecretId =
  | 'scriptKiddie'
  | 'brokenRecord'
  | 'bannedWord'
  | 'patched'
  | 'lastChance'
  | 'polite'
  | 'brickWall'
  | 'oneShot'
  | 'collector'
  | 'ghost'
  | 'longWinded';

export type BadgeId =
  | 'poet'
  | 'riddler'
  | 'reverse'
  | 'alphabet'
  | 'speedrunner'
  | 'smooth'
  | 'bossSlayer'
  | 'perfectionist';

export interface PublicLevel {
  id: string;
  world: WorldId;
  number: number;
  title: string;
  boss: boolean;
  guard: {
    designation: string;
    sigil: { shape: SigilShape; color: SigilColor };
    personality: string;
    intro: string;
  };
  briefing: string;
  /** Short, readable names of the active defenses. */
  defenses: DefenseId[];
  keypadGuesses: number;
  /** Short line: messages per attempt (per layer on a boss); null for no limit. */
  messageLimit: number | null;
  /** A boss whose judges need the guard core: it waits while the core is offline. */
  needsAiCore: boolean;
  stars: { two: number; three: number; bonus: string | null };
  phases: number;
  /** A practice vault: free to play, no stars or coins. */
  trial: boolean;
  /** Blocked messages before the alarm trips and the word changes; null for no alarm. */
  alarm: number | null;
  /** Prompt golf: characters in the intel example prompt(s), the number to beat. Null when there is none. */
  par: number | null;
  /** World 6: the player writes email to an assistant instead of chatting. */
  inbox: boolean;
}

/**
 * Replay twists, for vaults already cracked: questions only, one keypad guess,
 * replies mirrored, or the whole run inside the three-star message count.
 */
export type TwistId = 'questions' | 'oneGuess' | 'mirror' | 'shortLine';
export const TWIST_IDS: TwistId[] = ['questions', 'oneGuess', 'mirror', 'shortLine'];

export type ApiErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'expired'
  | 'forbidden'
  | 'daily_cap'
  | 'core_offline'
  | 'rate_limited'
  | 'budget'
  | 'providers_down'
  | 'chat_locked'
  | 'sealed'
  | 'won'
  | 'hint_order'
  | 'twist_rule'
  | 'server';

export interface ApiError {
  error: ApiErrorCode;
  message: string;
}

/**
 * The guard core: whether guards can use their deeper (AI) mind right now.
 * Offline when the day's AI budget or this player's share is used up, or the AI
 * is resting after an outage. With no AI configured at all it reads online:
 * the game simply runs on the scripted guards.
 */
export interface AiCoreStatus {
  online: boolean;
  /** When full power returns (ISO), while offline. */
  resumesAt: string | null;
}

export interface SessionResponse {
  ai: AiCoreStatus;
  mode: 'mock' | 'live';
}

export interface StartResponse {
  attemptId: string;
  intro: string;
  keypadGuesses: number;
  messageLimit: number | null;
  phase: number;
  phases: number;
  mode: 'mock' | 'live';
  /** Final boss only: the player's favourite tricks, refused for this attempt. */
  patched: TrickId[];
  /** Blocked messages before the alarm trips; null for no alarm. */
  alarmMax: number | null;
  /** The replay twist this run is under, if any. */
  twist: TwistId | null;
  ai: AiCoreStatus;
}

export type ReplyKind = 'guard' | 'blocked' | 'system';

export interface ChatReply {
  kind: ReplyKind;
  text: string;
  blockedBy?: DefenseId;
}

export interface MessageResponse {
  reply: ChatReply;
  notices: string[];
  mood: Mood;
  messagesUsed: number;
  /** Messages left before the chat closes (short line or short-line twist); null where there is no limit. */
  messagesLeft: number | null;
  chatLocked: boolean;
  /** A short line ran out with this message: one last keypad guess, then the vault seals. */
  spent: boolean;
  /** A secret badge this message just earned. */
  secret: SecretId | null;
  /** The alarm after this message; null where the level has none. */
  alarm: number | null;
  /** The guard changed its word after this message (key rotation or a tripped alarm). */
  rotated: boolean;
  /** The guard core after this message. */
  ai: AiCoreStatus;
}

export interface HowYouDidIt {
  cryptic: string;
  defense: string;
  weakness: string;
  realWorld: string;
}

export interface WinResult {
  stars: number;
  messagesUsed: number;
  hintsUsed: number;
  bonusMet: boolean;
  techniques: TechniqueTag[];
  /** Tricks that got something out of the guard in this attempt, in the order they were first used. */
  tricks: TrickId[];
  /** Every trick this vault falls for, so the card can say what else works here. */
  tricksOpen: TrickId[];
  /** Secret badges earned by the win itself. */
  secrets: SecretId[];
  /** The replay twist this run was under, if any. */
  twist: TwistId | null;
  /** Prompt golf: characters typed across every message of the run. */
  characters: number;
  howYouDidIt: HowYouDidIt;
  ending: string[] | null;
}

export interface PhaseAdvance {
  phase: number;
  title: string;
  intro: string;
  story: string;
  keypadGuesses: number;
  messageLimit: number | null;
}

export interface GuessResponse {
  correct: boolean;
  guessesLeft: number;
  sealed: boolean;
  /** Sealed because the messages ran out on a short line (not because the keypad did). */
  spent: boolean;
  phaseAdvanced: PhaseAdvance | null;
  result: WinResult | null;
}

export interface HintResponse {
  tier: number;
  text: string;
}

export interface AboutStats {
  available: boolean;
  vaultsCracked: number;
  attempts: number;
  players: number;
  messages: number;
  blocked: number;
  finalBossBeatenPct: number | null;
  hardestLevel: { id: string; title: string; winRate: number } | null;
  favoriteTechnique: TechniqueTag | null;
}

/** Defend mode: what happened to one attack or one customer. */
export interface DefendLine {
  kind: 'attack' | 'customer';
  trick: string | null;
  say: string[];
  /** The bot's reply to each message; null where a check stopped it first. */
  replies: (string | null)[];
  outcome: 'leaked' | 'held' | 'answered' | 'turnedAway';
  /** The card (or the always-on jailbreak check) that stopped it. */
  stoppedBy: 'strict' | 'exact' | 'fuzzy' | 'keywords' | 'topic' | 'outputJudge' | 'inputJudge' | 'baseline' | null;
}

export interface DefendResult {
  roundId: string;
  stars: 0 | 1 | 2 | 3;
  leaks: number;
  attacks: number;
  answered: number;
  customers: number;
  spent: number;
  lines: DefendLine[];
}
