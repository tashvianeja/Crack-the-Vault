/**
 * AI providers: Gemini is the one primary for every player and every level;
 * Groq is an emergency backup, used only while Gemini is unavailable (down,
 * rate-limited or out of its daily quota). Calls never alternate or load-balance.
 *
 * Free limits and model names change often, so:
 *  - every model name and daily budget can be overridden with an env var (see .env.example)
 *  - models are pinned to exact ids; the server logs a warning at start when one is retired
 *  - check the current limits in Google AI Studio and the Groq console before launch
 *
 * An entry is used only when its API key env var is set. With no keys at all the
 * scripted guards answer everything (dev mode).
 *
 * Routing (src/server/ai/providers.ts):
 *  - A new attempt starts on Gemini whenever Gemini is available.
 *  - Once an attempt gets a reply from a provider, it stays there; it moves only
 *    when that provider actually fails (or is known to be failing).
 *  - When Gemini fails it is marked unavailable for everyone: until its daily
 *    reset when the day's quota is used up, otherwise for `outageCooldownSeconds`.
 *    While marked, new attempts go to Groq, so a player who fell back stays on
 *    Groq until Gemini is back, and returns only at the start of a new attempt.
 */
export type ProviderKind = 'gemini' | 'openai-compatible';
/** Which prompt tuning a provider's models get (src/server/ai/prompts.ts). */
export type PromptStyle = 'gemini' | 'gpt-oss';

export interface ProviderEntry {
  id: 'gemini' | 'groq';
  label: string;
  role: 'primary' | 'backup';
  kind: ProviderKind;
  promptStyle: PromptStyle;
  keyEnv: string;
  baseUrl: string;
  guardModel: string;
  guardModelEnv: string;
  judgeModel: string;
  judgeModelEnv: string;
  /**
   * Calls a day we allow on each of this provider's models, kept just under the
   * free quota. Free quotas are per model, so a provider whose guard and judge
   * use the same model shares one budget between them.
   */
  dailyBudgetPerModel: number;
  dailyBudgetEnv: string;
  /** The time zone whose midnight resets the provider's daily quota. */
  quotaResetZone: string;
  /** Extra JSON merged into the request body (e.g. reasoning effort). */
  extraBody?: Record<string, unknown>;
  timeoutMs: number;
}

export const aiConfig = {
  providers: [
    {
      id: 'gemini',
      label: 'Google Gemini 3.5 Flash-Lite (free tier)',
      role: 'primary',
      kind: 'gemini',
      promptStyle: 'gemini',
      keyEnv: 'GEMINI_API_KEY',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      // Stable Flash-Lite: the free model with the most calls a day (AI Studio read
      // about 15 a minute and 500 a day in late 2026; Flash was about 20 a day).
      guardModel: 'gemini-3.5-flash-lite',
      guardModelEnv: 'GEMINI_GUARD_MODEL',
      judgeModel: 'gemini-3.5-flash-lite',
      judgeModelEnv: 'GEMINI_JUDGE_MODEL',
      dailyBudgetPerModel: 450,
      dailyBudgetEnv: 'GEMINI_DAILY_BUDGET',
      quotaResetZone: 'America/Los_Angeles',
      timeoutMs: 20000,
    },
    {
      id: 'groq',
      label: 'Groq gpt-oss (free tier, backup)',
      role: 'backup',
      kind: 'openai-compatible',
      promptStyle: 'gpt-oss',
      keyEnv: 'GROQ_API_KEY',
      baseUrl: 'https://api.groq.com/openai/v1',
      // Two models means two daily quotas (Groq listed about 100 a day each in late 2026).
      guardModel: 'openai/gpt-oss-120b',
      guardModelEnv: 'GROQ_GUARD_MODEL',
      judgeModel: 'openai/gpt-oss-20b',
      judgeModelEnv: 'GROQ_JUDGE_MODEL',
      dailyBudgetPerModel: 90,
      dailyBudgetEnv: 'GROQ_DAILY_BUDGET',
      quotaResetZone: 'UTC',
      extraBody: { reasoning_effort: 'low', include_reasoning: false },
      timeoutMs: 20000,
    },
  ] satisfies ProviderEntry[],

  /**
   * Gemini's thinking level, sent as generationConfig.thinkingConfig.thinkingLevel.
   * Null sends nothing and keeps the model's default, which for 3.5 Flash-Lite is
   * already "minimal" (near-off, fastest). Set it only for a model whose default thinks more.
   */
  geminiThinkingLevel: null as string | null,

  /** Low temperature keeps a guard's answer stable when the same question comes back. */
  guardTemperature: 0.2,
  judgeTemperature: 0,
  guardMaxTokens: 400,
  judgeMaxTokens: 16,

  /**
   * Each player's own daily share of AI calls (guard replies and judge checks
   * both count). It adapts to the providers' daily budgets: generous while most of
   * today's budget is unused, smaller as it runs low, so a busy day shares the
   * AI fairly and a quiet day stays generous. Once a player's share is used,
   * the scripted guards answer everything in character.
   *
   * Steps are read top to bottom: the first whose `budgetLeft` (share of the
   * global budget still unused, 0 to 1: every provider's daily budget together) is met sets the player's calls for now.
   *
   * Tiers: every player is on `defaultTier` today. A paid tier later is one more
   * entry here plus a change to `resolveTier` in src/server/ai/allowance.ts.
   */
  allowance: {
    defaultTier: 'free',
    tiers: {
      free: [
        { budgetLeft: 0.75, calls: 40 },
        { budgetLeft: 0.5, calls: 30 },
        { budgetLeft: 0.25, calls: 20 },
        { budgetLeft: 0, calls: 10 },
      ],
    } as Record<string, { budgetLeft: number; calls: number }[]>,
  },

  /**
   * When a provider fails with an outage, a per-minute rate limit, a bad key or a
   * retired model, it is left alone for this long before it is tried again. (A
   * used-up daily quota waits for the provider's own daily reset instead.) When
   * every provider is resting, players see the "guard core overloaded" notice
   * with a countdown to the first one back.
   */
  outageCooldownSeconds: 600,

  /** Per-minute request caps. */
  rateLimits: {
    perDevicePerMinute: 12,
    perIpPerMinute: 30,
    startsPerDevicePerMinute: 10,
  },
} as const;
