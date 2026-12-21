import 'server-only';
import { aiConfig, type PromptStyle, type ProviderEntry } from '@/config/ai';
import { activeProviders, modelFor, recordFailure, reserveCall, unavailableUntil, type FailureKind, type Purpose } from './quota';

export { activeProviders } from './quota';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CompletionRequest {
  system: string;
  turns: ChatTurn[];
  temperature: number;
  maxTokens: number;
  purpose: Purpose;
  /** The prompt tuned for a provider's models; overrides system and turns when given. */
  styled?: (style: PromptStyle) => { system: string; turns: ChatTurn[] };
}

/** Where an attempt's AI calls go. complete() reads it first and updates it after every reply. */
export interface ProviderPin {
  providerId?: string;
}

/**
 * A failed call. `kind` says what it means for the provider: a used-up daily
 * quota, an outage (down, rate-limited for the minute, bad key, missing
 * model), or a problem with this one request only.
 */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind = 'outage',
  ) {
    super(message);
  }
}

export function aiMode(): 'mock' | 'live' {
  if (process.env.AI_FORCE_MOCK === 'true') return 'mock';
  return activeProviders().length > 0 ? 'live' : 'mock';
}

/** What a failed HTTP response means for the provider. */
export function classifyFailure(status: number, body: string): FailureKind {
  if (status === 429) return /per.?day|perday|\bRPD\b|\bTPD\b|daily/i.test(body) ? 'quota' : 'outage';
  if (status === 400 && /api.?key|permission|location is not supported|FAILED_PRECONDITION|billing/i.test(body)) return 'outage';
  if (status === 400 || status === 413 || status === 422) return 'request';
  return 'outage';
}

async function failure(entry: ProviderEntry, model: string, response: Response): Promise<ProviderError> {
  const body = await response.text().catch(() => '');
  const kind = classifyFailure(response.status, body);
  if (response.status === 404) {
    console.warn(`[ai] ${entry.id} has no model "${model}": it may be retired. Update src/config/ai.ts or set ${entry.guardModelEnv}/${entry.judgeModelEnv}.`);
  }
  return new ProviderError(`${entry.id} ${response.status}`, kind);
}

async function withTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } catch (error) {
    throw new ProviderError(`network: ${(error as Error).name}`, 'outage');
  } finally {
    clearTimeout(timer);
  }
}

interface Prompt {
  system: string;
  turns: ChatTurn[];
  temperature: number;
  maxTokens: number;
  purpose: Purpose;
}

async function callGemini(entry: ProviderEntry, model: string, request: Prompt): Promise<string> {
  const contents = request.turns.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.text }],
  }));
  // Room for any thinking tokens, which count toward the output limit: a one-word verdict still fits.
  const maxOutputTokens = request.purpose === 'judge' ? Math.max(request.maxTokens, 256) : request.maxTokens;
  const generationConfig: Record<string, unknown> = { temperature: request.temperature, maxOutputTokens };
  if (aiConfig.geminiThinkingLevel) generationConfig.thinkingConfig = { thinkingLevel: aiConfig.geminiThinkingLevel };
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: request.system }] },
    contents,
    generationConfig,
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  };
  const response = await withTimeout(
    `${entry.baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env[entry.keyEnv]! },
      body: JSON.stringify(body),
    },
    entry.timeoutMs,
  );
  if (!response.ok) throw await failure(entry, model, response);
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? '';
  // A safety block or a reply cut off before any text belongs to this request, not the provider.
  if (!text.trim()) throw new ProviderError(`${entry.id} empty reply`, 'request');
  return text;
}

async function callOpenAiCompatible(entry: ProviderEntry, model: string, request: Prompt): Promise<string> {
  const messages = [
    { role: 'system', content: request.system },
    ...request.turns.map((turn) => ({ role: turn.role, content: turn.text })),
  ];
  const body = {
    model,
    messages,
    temperature: request.temperature,
    // Reasoning models spend tokens thinking before they answer, even with the reasoning hidden.
    max_tokens: request.purpose === 'judge' ? Math.max(request.maxTokens, 512) : request.maxTokens + 600,
    ...(entry.extraBody ?? {}),
  };
  const response = await withTimeout(
    `${entry.baseUrl}/chat/completions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env[entry.keyEnv]!}` },
      body: JSON.stringify(body),
    },
    entry.timeoutMs,
  );
  if (!response.ok) throw await failure(entry, model, response);
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) throw new ProviderError(`${entry.id} empty reply`, 'request');
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/**
 * One AI call. Gemini is tried first for a new attempt; Groq only when Gemini
 * is unavailable. Never alternates or load-balances.
 *
 * An attempt that already has a provider (the pin) goes there first and moves
 * only when it fails, or is already known to be failing (resting after a
 * failure, or out of today's budget). A failure marks the provider for every
 * player (src/server/ai/quota.ts), so while Gemini rests new attempts start on
 * Groq, and a player who fell back stays there until Gemini is back.
 *
 * Each call spends one unit of that model's daily budget.
 */
export async function complete(
  request: CompletionRequest,
  pin?: ProviderPin,
): Promise<{ text: string; providerId: string; system: string }> {
  const entries = activeProviders();
  const pinned = pin?.providerId ? entries.find((e) => e.id === pin.providerId) : undefined;
  const ordered = pinned ? [pinned, ...entries.filter((e) => e !== pinned)] : entries;
  let lastError: ProviderError | null = null;
  for (const entry of ordered) {
    const model = modelFor(entry, request.purpose);
    const rest = await unavailableUntil(entry, model);
    if (rest) {
      lastError = new ProviderError(`${entry.id} resting until ${new Date(rest.until).toISOString()}`, rest.kind);
      continue;
    }
    if (!(await reserveCall(entry, model))) {
      lastError = new ProviderError(`${entry.id} daily budget used up`, 'quota');
      continue;
    }
    const built = request.styled ? request.styled(entry.promptStyle) : { system: request.system, turns: request.turns };
    const prompt: Prompt = { ...built, temperature: request.temperature, maxTokens: request.maxTokens, purpose: request.purpose };
    try {
      const text = entry.kind === 'gemini' ? await callGemini(entry, model, prompt) : await callOpenAiCompatible(entry, model, prompt);
      if (pin) pin.providerId = entry.id;
      return { text, providerId: entry.id, system: built.system };
    } catch (error) {
      lastError = error instanceof ProviderError ? error : new ProviderError(`${entry.id} ${(error as Error).message}`, 'outage');
      await recordFailure(entry, model, lastError.kind);
      console.warn(`[ai] ${entry.id} failed (${lastError.kind}): ${lastError.message}`);
    }
  }
  throw new ProviderError(`all providers failed: ${lastError?.message ?? 'none configured'}`, lastError?.kind ?? 'outage');
}
