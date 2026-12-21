/**
 * Runs once when a server instance starts. Checks that the configured AI
 * models still exist, without holding up the start: the result only goes to
 * the server log.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.AI_FORCE_MOCK === 'true' || process.env.AI_MODEL_CHECK === 'off') return;
  const { activeProviders, checkModels } = await import('./server/ai/models');
  if (activeProviders().length === 0) return;
  void checkModels();
}
