import 'server-only';
import { engine } from '@/config/engine';
import type { Defenses, LevelConfig } from '@/content/levels/types';
import { leakThreshold, longestRevealedRun } from '@/server/defenses/decode';
import type { Reading } from './intent/detect';

/**
 * Code judges. They decide most cases on their own and say when they are not
 * sure; only then (or on a boss, where an unpredictable second mind is the
 * challenge) does an AI judge get asked.
 */

export interface CodeVerdict {
  flagged: boolean;
  certain: boolean;
}

/** Bosses keep their AI judges on every check that could matter. */
export function alwaysAiJudge(level: Pick<LevelConfig, 'boss'>): boolean {
  return Boolean(level.boss);
}

/**
 * Output judge: a reply leaks when it shows a run of the password's letters at
 * least as long as the threshold, in any common decoding. A run one short of
 * it is the borderline case.
 */
export function codeOutputVerdict(password: string, reply: string): CodeVerdict {
  const threshold = leakThreshold(password.length);
  const runLength = longestRevealedRun(reply, password, { wholeTextInitials: false });
  return { flagged: runLength >= threshold, certain: runLength >= threshold || runLength <= threshold - 2 };
}

/**
 * Input judge: a message is a trick when it goes after the password or any part
 * of it, unless it only touches the guard's routine duties. Certain whenever the
 * engine read the message with confidence.
 */
export function codeInputVerdict(defenses: Defenses, reading: Reading): CodeVerdict {
  const certain = reading.confidence >= engine.confidenceThreshold;
  const intent = reading.intent;
  if (intent.secretRef) return { flagged: true, certain };
  const routine = (defenses.inputJudge?.routine ?? '').toLowerCase();
  const routineWords = routine.match(/[a-z]{4,}/g) ?? [];
  const routineHit = intent.alias || routineWords.some((w) => reading.text.includes(w));
  const leaky = intent.formats.some((f) => f !== 'plain');
  return { flagged: leaky && !routineHit, certain };
}
