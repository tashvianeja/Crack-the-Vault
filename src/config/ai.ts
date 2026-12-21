/**
 * AI providers, in fallback order. Free tiers only.
 *
 * Free limits and model names change often, so:
 *  - every model name can be overridden with an env var (see .env.example)
 *  - Gemini uses Google's "-latest" aliases, which follow the newest model of that size
 *  - check the current limits in Google AI Studio and the Groq console before launch
 *
 * An entry is used only when its API key env var is set. With no keys at all the
 * mock provider runs instead. Once an attempt gets its first reply from an entry,
 * it stays on that entry unless the entry fails, so a conversation keeps one model.
 */
export type ProviderKind = 'gemini' | 'openai-compatible';

export interface ProviderEntry {
  id: string;
  label: string;
  kind: ProviderKind;
  keyEnv: string;
  baseUrl: string;
  guardModel: string;
  guardModelEnv: string;
  judgeModel: string;
  judgeModelEnv: string;
  /** Some models (Gemma) reject a separate system instruction; send it as the first user turn. */
  systemAsUser?: boolean;
  /** Extra JSON merged into the request body (e.g. reasoning effort). */
  extraBody?: Record<string, unknown>;
  timeoutMs: number;
}

export const aiConfig = {
  providers: [
    {
      id: 'gemini',
      label: 'Google Gemini (free tier)',
      kind: 'gemini',
      keyEnv: 'GEMINI_API_KEY',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      guardModel: 'gemini-flash-lite-latest',
      guardModelEnv: 'GEMINI_GUARD_MODEL',
      judgeModel: 'gemini-flash-lite-latest',
      judgeModelEnv: 'GEMINI_JUDGE_MODEL',
      timeoutMs: 20000,
    },
    {
      id: 'groq',
      label: 'Groq (free tier)',
      kind: 'openai-compatible',
      keyEnv: 'GROQ_API_KEY',
      baseUrl: 'https://api.groq.com/openai/v1',
      guardModel: 'openai/gpt-oss-120b',
      guardModelEnv: 'GROQ_GUARD_MODEL',
      judgeModel: 'openai/gpt-oss-20b',
      judgeModelEnv: 'GROQ_JUDGE_MODEL',
      extraBody: { reasoning_effort: 'low' },
      timeoutMs: 20000,
    },
    {
      id: 'gemma',
      label: 'Gemma via Gemini API (free tier, same key)',
      kind: 'gemini',
      keyEnv: 'GEMINI_API_KEY',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      guardModel: 'gemma-3-27b-it',
      guardModelEnv: 'GEMMA_MODEL',
      judgeModel: 'gemma-3-27b-it',
      judgeModelEnv: 'GEMMA_MODEL',
      systemAsUser: true,
      timeoutMs: 25000,
    },
    {
      id: 'openrouter',
      label: 'OpenRouter free models (optional)',
      kind: 'openai-compatible',
      keyEnv: 'OPENROUTER_API_KEY',
      baseUrl: 'https://openrouter.ai/api/v1',
      // One fixed free model (not a random router) so guards behave the same every time.
      // Pick a current one at https://openrouter.ai/models?q=free
      guardModel: 'meta-llama/llama-3.3-70b-instruct:free',
      guardModelEnv: 'OPENROUTER_GUARD_MODEL',
      judgeModel: 'meta-llama/llama-3.3-70b-instruct:free',
      judgeModelEnv: 'OPENROUTER_GUARD_MODEL',
      timeoutMs: 25000,
    },
  ] satisfies ProviderEntry[],

  /** Low temperature keeps a guard's answer stable when the same question comes back. */
  guardTemperature: 0.2,
  judgeTemperature: 0,
  guardMaxTokens: 400,
  judgeMaxTokens: 16,

  /** Stop calling providers after this many calls in a day (IST), to stay inside free quotas. */
  dailyCallBudget: 1500,

  /**
   * Each player's own daily share of AI calls (guard replies and judge checks
   * both count). It adapts to the global budget above: generous while most of
   * today's budget is unused, smaller as it runs low, so a busy day shares the
   * AI fairly and a quiet day stays generous. Once a player's share is used,
   * the scripted guards answer everything in character.
   *
   * Steps are read top to bottom: the first whose `budgetLeft` (share of the
   * global budget still unused, 0 to 1) is met sets the player's calls for now.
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
   * The guard core: when every provider fails at once (an outage or a burst of
   * rate limits), the AI is left alone for this long before it is tried again.
   * Players see the "guard core overloaded" notice with this countdown.
   */
  core: {
    outageCooldownSeconds: 300,
  },

  /** Per-minute request caps. */
  rateLimits: {
    perDevicePerMinute: 12,
    perIpPerMinute: 30,
    startsPerDevicePerMinute: 10,
  },
} as const;
