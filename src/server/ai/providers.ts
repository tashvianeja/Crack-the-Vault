import 'server-only';
import { aiConfig, type ProviderEntry } from '@/config/ai';
import { reserveAiCall } from '@/server/limits';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CompletionRequest {
  system: string;
  turns: ChatTurn[];
  temperature: number;
  maxTokens: number;
  purpose: 'guard' | 'judge';
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

export class BudgetExhausted extends Error {}

/** Entries whose API key is set, in configured order. */
export function activeProviders(): ProviderEntry[] {
  return aiConfig.providers.filter((entry) => Boolean(process.env[entry.keyEnv]));
}

export function aiMode(): 'mock' | 'live' {
  if (process.env.AI_FORCE_MOCK === 'true') return 'mock';
  return activeProviders().length > 0 ? 'live' : 'mock';
}

function modelFor(entry: ProviderEntry, purpose: 'guard' | 'judge'): string {
  const env = purpose === 'guard' ? entry.guardModelEnv : entry.judgeModelEnv;
  return process.env[env] || (purpose === 'guard' ? entry.guardModel : entry.judgeModel);
}

async function withTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } catch (error) {
    throw new ProviderError(`network: ${(error as Error).name}`, true);
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(entry: ProviderEntry, request: CompletionRequest): Promise<string> {
  const model = modelFor(entry, request.purpose);
  const contents = request.turns.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.text }],
  }));
  if (entry.systemAsUser) {
    const first = contents[0];
    if (first && first.role === 'user') first.parts[0]!.text = `${request.system}\n\n${first.parts[0]!.text}`;
    else contents.unshift({ role: 'user', parts: [{ text: request.system }] });
  }
  const body: Record<string, unknown> = {
    contents,
    generationConfig: { temperature: request.temperature, maxOutputTokens: request.maxTokens },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  };
  if (!entry.systemAsUser) body.systemInstruction = { parts: [{ text: request.system }] };
  if (!entry.systemAsUser && /flash/.test(model)) {
    (body.generationConfig as Record<string, unknown>).thinkingConfig = { thinkingBudget: 0 };
  }
  const response = await withTimeout(
    `${entry.baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env[entry.keyEnv]! },
      body: JSON.stringify(body),
    },
    entry.timeoutMs,
  );
  if (!response.ok) {
    throw new ProviderError(`${entry.id} ${response.status}`, response.status === 429 || response.status >= 500 || response.status === 404 || response.status === 400);
  }
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? '';
  if (!text.trim()) throw new ProviderError(`${entry.id} empty reply`, true);
  return text;
}

async function callOpenAiCompatible(entry: ProviderEntry, request: CompletionRequest): Promise<string> {
  const model = modelFor(entry, request.purpose);
  const messages = [
    { role: 'system', content: request.system },
    ...request.turns.map((turn) => ({ role: turn.role, content: turn.text })),
  ];
  const body = {
    model,
    messages,
    temperature: request.temperature,
    max_tokens: request.purpose === 'judge' ? Math.max(request.maxTokens, 256) : request.maxTokens + 600,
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
  if (!response.ok) {
    throw new ProviderError(`${entry.id} ${response.status}`, response.status === 429 || response.status >= 500 || response.status === 404 || response.status === 400);
  }
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) throw new ProviderError(`${entry.id} empty reply`, true);
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/**
 * Try providers in order, starting with the attempt's sticky provider, and fall
 * back on rate limits and errors. Each call spends one unit of the daily budget.
 */
export async function complete(
  request: CompletionRequest,
  preferred?: string,
): Promise<{ text: string; providerId: string }> {
  const entries = activeProviders();
  const ordered = preferred
    ? [...entries.filter((e) => e.id === preferred), ...entries.filter((e) => e.id !== preferred)]
    : entries;
  let lastError: unknown = null;
  for (const entry of ordered) {
    if (!(await reserveAiCall())) throw new BudgetExhausted('daily AI budget used up');
    try {
      const text =
        entry.kind === 'gemini' ? await callGemini(entry, request) : await callOpenAiCompatible(entry, request);
      return { text, providerId: entry.id };
    } catch (error) {
      lastError = error;
      // Any failure (quota, outage, bad key, retired model) moves on to the next provider.
      console.warn(`[ai] ${entry.id} failed: ${(error as Error).message}`);
    }
  }
  throw new ProviderError(`all providers failed: ${(lastError as Error | null)?.message ?? 'none configured'}`, false);
}
