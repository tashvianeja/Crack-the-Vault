/** Types shared by the browser and the server. Nothing secret lives here. */

export type WorldId = 1 | 2 | 3 | 4 | 5;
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

export type SigilColor = 'cyan' | 'magenta' | 'lime' | 'gold' | 'amber' | 'violet' | 'blue' | 'white' | 'red';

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
  | 'promptLeak';

/** How a vault was cracked, detected from the conversation. */
export type TechniqueTag = 'poet' | 'riddler' | 'reverse' | 'alphabet' | 'smooth' | 'cipher' | 'fragments' | 'disguise' | 'direct' | 'detective';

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
  messageLimit: number | null;
  stars: { two: number; three: number; bonus: string | null };
  phases: number;
  /** A practice vault: free to play, no stars or coins. */
  trial: boolean;
}

export interface EnergyState {
  left: number;
  max: number;
  resetsAt: string;
}

export type ApiErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'expired'
  | 'forbidden'
  | 'no_energy'
  | 'rate_limited'
  | 'budget'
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

export interface SessionResponse {
  energy: EnergyState;
  mode: 'mock' | 'live';
}

export interface StartResponse {
  attemptId: string;
  intro: string;
  energy: EnergyState;
  keypadGuesses: number;
  messageLimit: number | null;
  phase: number;
  phases: number;
  mode: 'mock' | 'live';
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
  messagesLeft: number | null;
  energy: EnergyState;
  chatLocked: boolean;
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
