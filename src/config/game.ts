/** Game economy and limits. Everything tunable sits here. */
export const game = {
  /** The game day: daily counters (the hidden message cap, the AI budget) reset at midnight in this zone. */
  day: {
    resetTimeZone: 'Asia/Kolkata',
    resetLabel: '00:00 IST',
  },
  /**
   * Hidden spam guard: messages one player can send in a day across every vault.
   * Never shown in the game; a real player should not reach it. Overridable with
   * DAILY_MESSAGE_CAP on the server. Practice vaults do not count.
   */
  dailyMessageCap: 300,
  /**
   * Short lines: only vaults whose challenge is a tight message limit have one
   * (defenses.messageLimit). When the messages run out the keypad takes its last
   * guesses, then the vault seals and the player reboots with a new password.
   */
  messageLimit: {
    /** The counter turns hot at this many messages left. */
    warnAt: 1,
    /** Keypad guesses left after the last message, before the vault seals. */
    lastGuesses: 1,
  },
  coins: {
    perNewStar: 10,
    starting: 30,
  },
  /** Coin cost of hint 1, 2 and 3. */
  hintCosts: [10, 25, 50] as const,
  /** Coins for clearing a replay twist on a vault for the first time. */
  twistCoins: 15,
  /** Using any hint caps that attempt at this many stars. */
  hintStarCap: 2,
  keypad: {
    defaultGuesses: 5,
    maxLength: 16,
  },
  /** World 6 emails: subject, body and hidden text together. */
  inbox: { maxLength: 520, subjectMax: 80 },
  chat: {
    maxMessageLength: 300,
    /** Turns of history sent to the model (one turn = player + guard). */
    historyTurns: 10,
    /** Near-identical messages allowed before the guard brushes the player off. */
    repeatThreshold: 3,
  },
  /** Total stars needed to open each world. Beating the previous world's boss is also required. */
  worldUnlockStars: { 1: 0, 2: 15, 3: 35, 4: 60, 5: 90, 6: 35 } as Record<number, number>,
  /** Worlds that open after a boss other than the one just before them. World 6 opens beside World 3. */
  worldUnlockAfter: { 6: 2 } as Record<number, number>,
  /** Total stars needed for each rank (same order as brand.ranks). */
  rankStars: [0, 20, 50, 90, 130],
  /** Recent passwords remembered per player so they never repeat. */
  recentPasswords: 50,
  /**
   * The alarm, from World 4 on (not in practice). Each blocked message raises it;
   * when it reaches the world's maximum the guard changes its word and the alarm resets.
   */
  alarm: { fromWorld: 4, max: { 4: 4, 5: 3, 6: 3 } as Record<number, number> },
  /** Guard sigil mood from blocked attempts in this attempt. */
  mood: { suspiciousAt: 1, alarmedAt: 3 },
  /** Attempt records expire after this many seconds of inactivity. */
  attemptTtlSeconds: 60 * 60 * 24,
} as const;

export type Game = typeof game;
