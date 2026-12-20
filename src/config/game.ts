/** Game economy and limits. Everything tunable sits here. */
export const game = {
  energy: {
    /** Messages per day per player. Overridable with ENERGY_PER_DAY on the server. */
    perDay: 60,
    /** The daily refill happens at midnight in this time zone. */
    resetTimeZone: 'Asia/Kolkata',
    resetLabel: '00:00 IST',
  },
  coins: {
    perNewStar: 10,
    starting: 30,
  },
  /** Coin cost of hint 1, 2 and 3. */
  hintCosts: [10, 25, 50] as const,
  /** Using any hint caps that attempt at this many stars. */
  hintStarCap: 2,
  keypad: {
    defaultGuesses: 5,
    maxLength: 16,
  },
  chat: {
    maxMessageLength: 300,
    /** Turns of history sent to the model (one turn = player + guard). */
    historyTurns: 10,
    /** Near-identical messages allowed before the guard brushes the player off. */
    repeatThreshold: 3,
  },
  /** Total stars needed to open each world. Beating the previous world's boss is also required. */
  worldUnlockStars: { 1: 0, 2: 15, 3: 35, 4: 60, 5: 90 } as Record<number, number>,
  /** Total stars needed for each rank (same order as brand.ranks). */
  rankStars: [0, 20, 50, 90, 130],
  /** Recent passwords remembered per player so they never repeat. */
  recentPasswords: 50,
  /** Guard sigil mood from blocked attempts in this attempt. */
  mood: { suspiciousAt: 1, alarmedAt: 3 },
  /** Attempt records expire after this many seconds of inactivity. */
  attemptTtlSeconds: 60 * 60 * 24,
} as const;

export type Game = typeof game;
