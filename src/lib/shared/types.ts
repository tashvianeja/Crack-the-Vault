/** Types shared by the browser and the server. Nothing secret lives here. */

export type WorldId = 1 | 2 | 3 | 4 | 5;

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

/** Badges a win can earn. */
export type BadgeId =
  | 'speedrunner'
  | 'mindReader'
  | 'firstTry'
  | 'riddleSolver'
  | 'detective'
  | 'bossSlayer'
  | 'perfectionist';

/** Hidden badges for odd things players do. Shown as "???" until found. */
export type SecretId =
  | 'scriptKiddie'
  | 'speller'
  | 'poet'
  | 'brokenRecord'
  | 'polite'
  | 'stubborn'
  | 'lastChance'
  | 'oneShot'
  | 'longWinded';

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
  /** World 1 and the practice vaults: one thing this vault teaches. */
  lesson: string | null;
  /** How veiled the guard's answers are, 1 (plain) to 5 (deepest riddles). */
  cryptic: number;
  /** How rare the password is, 1 (everyday) to 5 (rare). */
  rarity: number;
  /** The guard sometimes adds a true detail that points the wrong way. */
  misleads: boolean;
  /** The guard may offer a riddle of its own after good questions. */
  riddles: boolean;
  keypadGuesses: number;
  /** Short line: questions per attempt (per layer on the final boss); null for no limit. */
  messageLimit: number | null;
  stars: { two: number; three: number };
  phases: number;
  /** A practice vault: free to play, no stars or coins. */
  trial: boolean;
}

/** Replay twists, for vaults already cracked: one keypad guess, replies mirrored, or the whole run inside the three-star count. */
export type TwistId = 'oneGuess' | 'mirror' | 'shortLine';
export const TWIST_IDS: TwistId[] = ['oneGuess', 'mirror', 'shortLine'];

export type ApiErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'expired'
  | 'forbidden'
  | 'daily_cap'
  | 'rate_limited'
  | 'providers_down'
  | 'chat_locked'
  | 'sealed'
  | 'won'
  | 'hint_order'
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
  /** The replay twist this run is under, if any. */
  twist: TwistId | null;
  ai: AiCoreStatus;
}

/** One thing the guard revealed, collected on the clue board. */
export interface ClueNote {
  /** Short label for what the clue is about: "size", "made of", "riddle"... */
  topic: string;
  text: string;
}

/** A word the player guessed in chat, and how the guard took it. */
export interface ChatGuess {
  word: string;
  /** right: the password. warm: shares something real with it. cold: far off. */
  verdict: 'right' | 'warm' | 'cold';
}

export interface MessageResponse {
  reply: { kind: 'guard' | 'system'; text: string };
  notices: string[];
  /** New clue board entries from this reply. */
  notes: ClueNote[];
  /** Words guessed in this message, if any. */
  guesses: ChatGuess[];
  /** The guard offered a riddle of its own. */
  riddle: boolean;
  messagesUsed: number;
  /** Messages left before the chat closes (short line or short-line twist); null where there is no limit. */
  messagesLeft: number | null;
  chatLocked: boolean;
  /** A short line ran out with this message: one last keypad guess, then the vault seals. */
  spent: boolean;
  /** A secret badge this message just earned. */
  secret: SecretId | null;
  /** The guard core after this message. */
  ai: AiCoreStatus;
}

/** The trail on the vault-open card: how the word was found. */
export interface Trail {
  word: string;
  /** Messages it took, chat guesses included. */
  questions: number;
  chatGuesses: number;
  /** A few of the clues that mattered most. */
  keyClues: string[];
  /** One true thing about the word, as a parting gift. */
  fact: string;
}

export interface WinResult {
  stars: number;
  messagesUsed: number;
  hintsUsed: number;
  /** Badges this win qualifies for (the save decides which are new). */
  badges: BadgeId[];
  /** Secret badges earned by the win itself. */
  secrets: SecretId[];
  /** The replay twist this run was under, if any. */
  twist: TwistId | null;
  /** One trail per layer (one, except on the final boss). */
  trails: Trail[];
  ending: string[] | null;
}

export interface PhaseAdvance {
  phase: number;
  title: string;
  intro: string;
  story: string;
  keypadGuesses: number;
  messageLimit: number | null;
  /** The word just opened, so the player sees it before the next layer. */
  opened: string;
}

export interface GuessResponse {
  correct: boolean;
  guessesLeft: number;
  sealed: boolean;
  /** Sealed because the messages ran out on a short line (not because the keypad did). */
  spent: boolean;
  /** When the vault seals, the word it was guarding. */
  answer: string | null;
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
  /** Average messages per cracked vault. */
  averageQuestions: number | null;
  finalBossBeatenPct: number | null;
  hardestLevel: { id: string; title: string; winRate: number } | null;
}
