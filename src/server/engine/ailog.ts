import 'server-only';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { engine } from '@/config/engine';
import { gameDay } from '@/lib/shared/progression';
import { getStore } from '@/server/store/kv';
import type { Reading } from './intent/detect';

/**
 * The miss log: messages the scripted engine could not read with confidence,
 * and what happened to them (sent to the AI, or answered by the engine because
 * no AI was available). Anonymous: no device id, no IP, the password masked,
 * email addresses and long numbers removed. Read it with `npm run ai-log`.
 */

export type MissOutcome = 'ai' | 'ai-failed' | 'no-keys' | 'budget' | 'allowance' | 'outage';

export interface MissEntry {
  /** Minute the message arrived (ISO, seconds dropped). */
  at: string;
  level: string;
  confidence: number;
  kind: Reading['kind'];
  reasons: string[];
  outcome: MissOutcome;
  text: string;
}

export const missLogKey = (dayKey: string) => `ailog:${dayKey}`;

/** Strip what could identify someone, and the live password. */
export function scrub(text: string, password: string): string {
  let out = text.slice(0, engine.aiLog.maxText);
  if (password) out = out.replace(new RegExp(password.replace(/[^a-z]/gi, ''), 'gi'), '[password]');
  return out
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/\+?\d[\d\s()-]{6,}\d/g, '[number]')
    .replace(/https?:\/\/\S+/g, '[link]');
}

export async function logMiss(input: { levelId: string; reading: Reading; outcome: MissOutcome; password: string }): Promise<void> {
  const entry: MissEntry = {
    at: new Date().toISOString().slice(0, 16),
    level: input.levelId,
    confidence: input.reading.confidence,
    kind: input.reading.kind,
    reasons: input.reading.reasons.slice(0, 4),
    outcome: input.outcome,
    text: scrub(input.reading.raw, input.password),
  };
  try {
    const store = getStore();
    await store.pushCapped(missLogKey(gameDay().dayKey), JSON.stringify(entry), engine.aiLog.perDay, engine.aiLog.days * 24 * 60 * 60);
    // The in-memory store dies with the dev server, so local runs also keep a file the script can read.
    if (store.kind === 'memory' && process.env.NODE_ENV !== 'production' && process.env.AI_LOG_FILE !== 'off') {
      const dir = join(process.cwd(), '.data');
      await mkdir(dir, { recursive: true });
      await appendFile(join(dir, 'ai-log.jsonl'), `${JSON.stringify(entry)}\n`);
    }
  } catch (error) {
    console.warn(`[ai-log] ${(error as Error).message}`);
  }
}
