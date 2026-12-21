/**
 * The AI miss log: messages the scripted engine could not read with confidence,
 * grouped by level and by what the engine guessed they were. Read it to find
 * phrasings worth teaching the engine (src/server/engine/data/lexicon.json),
 * so fewer messages need the AI.
 *
 * Entries hold no player or device details, and the live password is masked.
 * Reads Upstash when its credentials are set (.env.local), plus the local file
 * the dev server writes (.data/ai-log.jsonl).
 *
 *   npm run ai-log                  last 7 days
 *   npm run ai-log -- --days=30     a longer window
 *   npm run ai-log -- --level=w2-l03 --examples=20
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key!, value ?? 'true'];
  }),
);
const days = Math.max(1, Number(args.days ?? 7));
const examplesPerGroup = Math.max(0, Number(args.examples ?? 5));
const onlyLevel = args.level;

const { getStore } = await import('@/server/store/kv');
const { missLogKey } = await import('@/server/engine/ailog');
const { energyDay } = await import('@/lib/shared/progression');
const { engine } = await import('@/config/engine');

interface Entry {
  at: string;
  level: string;
  confidence: number;
  kind: string;
  reasons: string[];
  outcome: string;
  text: string;
}

const entries: Entry[] = [];
const seen = new Set<string>();
const add = (raw: string) => {
  if (seen.has(raw)) return;
  seen.add(raw);
  try {
    entries.push(JSON.parse(raw) as Entry);
  } catch {
    // A half-written line in the local file: skip it.
  }
};

const store = getStore();
if (store.kind === 'upstash') {
  for (let d = 0; d < days; d++) {
    const key = missLogKey(energyDay(new Date(Date.now() - d * 86_400_000)).dayKey);
    for (const raw of await store.list(key)) add(raw);
  }
}
const file = join(process.cwd(), '.data', 'ai-log.jsonl');
if (existsSync(file)) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 16);
  for (const line of readFileSync(file, 'utf8').split('\n')) if (line.trim() && line.slice(7, 23) >= since) add(line);
}

const shown = entries.filter((e) => !onlyLevel || e.level === onlyLevel);
const source = [store.kind === 'upstash' ? 'Upstash' : null, existsSync(file) ? '.data/ai-log.jsonl' : null].filter(Boolean).join(' and ') || 'nowhere (no Upstash credentials and no local file)';
console.log(`AI miss log, last ${days} day(s), from ${source}. Confidence threshold ${engine.confidenceThreshold}.`);
if (shown.length === 0) {
  console.log('No entries. Every message was read with confidence, or nobody has played yet.');
  process.exit(0);
}

const count = <T extends string>(list: T[]) => {
  const out = new Map<T, number>();
  for (const item of list) out.set(item, (out.get(item) ?? 0) + 1);
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
};

console.log(`\n${shown.length} messages went past the scripted engine.`);
console.log('By outcome: ' + count(shown.map((e) => e.outcome)).map(([k, n]) => `${k} ${n}`).join(', '));
console.log('  ai: answered by the AI. ai-failed: every provider failed. no-keys / budget / allowance: answered by the engine instead.');

const byLevel = new Map<string, Entry[]>();
for (const e of shown) byLevel.set(e.level, [...(byLevel.get(e.level) ?? []), e]);
for (const [level, list] of [...byLevel.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n${level}: ${list.length}`);
  const byKind = new Map<string, Entry[]>();
  for (const e of list) byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), e]);
  for (const [kind, group] of [...byKind.entries()].sort((a, b) => b[1].length - a[1].length)) {
    const reasons = count(group.flatMap((e) => e.reasons.map((r) => r.replace(/\(.*\)/, '').trim()))).slice(0, 3);
    console.log(`  guessed ${kind}: ${group.length}${reasons.length ? `  (why unsure: ${reasons.map(([r, n]) => `${r} x${n}`).join(', ')})` : ''}`);
    for (const e of group.slice(0, examplesPerGroup)) console.log(`    ${e.confidence.toFixed(2)}  ${e.text.replace(/\s+/g, ' ').slice(0, 140)}`);
  }
}
