import { aiConfig, type ProviderEntry } from '@/config/ai';

/**
 * Which providers and models are in use. No 'server-only' marker here: the
 * start-up model check (src/instrumentation.ts) loads this outside the React
 * server build. It only reads env vars, which never reach the browser.
 */

export type Purpose = 'guard' | 'judge';

/** Entries whose API key is set, in configured order (primary first). AI_ONLY_PROVIDER limits it to one. */
export function activeProviders(): ProviderEntry[] {
  const only = process.env.AI_ONLY_PROVIDER?.trim();
  return aiConfig.providers.filter((entry) => Boolean(process.env[entry.keyEnv]) && (!only || entry.id === only));
}

export function modelFor(entry: ProviderEntry, purpose: Purpose): string {
  const env = purpose === 'guard' ? entry.guardModelEnv : entry.judgeModelEnv;
  return process.env[env] || (purpose === 'guard' ? entry.guardModel : entry.judgeModel);
}

/** The distinct models a provider uses (one when guard and judge share a model). */
export function modelsOf(entry: ProviderEntry): string[] {
  return [...new Set([modelFor(entry, 'guard'), modelFor(entry, 'judge')])];
}

/**
 * Ask each provider whether its configured models still exist, and warn in the
 * server log when one does not (a retired or renamed model). Reading a model's
 * details uses no generation quota. Network trouble is ignored: the routing
 * handles outages on its own.
 */
export async function checkModels(fetchImpl: typeof fetch = fetch, warn: (line: string) => void = console.warn): Promise<string[]> {
  const missing: string[] = [];
  for (const entry of activeProviders()) {
    for (const model of modelsOf(entry)) {
      const gemini = entry.kind === 'gemini';
      const url = gemini ? `${entry.baseUrl}/models/${encodeURIComponent(model)}` : `${entry.baseUrl}/models/${model}`;
      const headers: Record<string, string> = gemini
        ? { 'x-goog-api-key': process.env[entry.keyEnv]! }
        : { Authorization: `Bearer ${process.env[entry.keyEnv]!}` };
      try {
        const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(10000) });
        if (response.status === 404) {
          missing.push(`${entry.id}:${model}`);
          warn(
            `[ai] ${entry.label}: model "${model}" was not found. It may have been retired or renamed. ` +
              `Pick a current one and set it in src/config/ai.ts or with ${entry.guardModelEnv} / ${entry.judgeModelEnv}.`,
          );
        }
      } catch {
        // Offline or slow: nothing to say about the model.
      }
    }
  }
  return missing;
}
