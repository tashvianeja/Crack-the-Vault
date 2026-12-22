/**
 * Security check on a production build (Section 13.3): nothing secret may reach
 * the browser. Scans everything Next.js serves to clients (static chunks and
 * prerendered pages) for the word pool and its facts, the guard text banks,
 * the AI prompt and API keys.
 *
 *   npm run build && npm run check:bundle
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const { levels } = await import('@/content/levels');
const { fill, brandVars } = await import('@/config/brand');

const root = join(process.cwd(), '.next');
if (!existsSync(root)) {
  console.error('No .next folder. Run "npm run build" first.');
  process.exit(2);
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(js|html|rsc|body|json|css|txt|meta)$/.test(name)) out.push(path);
  }
  return out;
}

// What the browser can download: client chunks plus prerendered HTML and RSC payloads.
const files = [...walk(join(root, 'static')), ...walk(join(root, 'server', 'app')).filter((f) => /\.(html|rsc|body)$/.test(f))];
const corpus = files.map((path) => ({ path, text: readFileSync(path, 'utf8') }));

/** A distinctive slice of a secret text: long enough that a match is not a coincidence. */
function probe(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 60 ? clean.slice(10, 60) : clean;
}

const secrets: { what: string; probe: string }[] = [];
for (const level of levels) {
  const vars = brandVars(level.world);
  for (const line of level.ending ?? []) {
    if (line.trim().length >= 24) secrets.push({ what: `${level.id} ending`, probe: probe(fill(line, vars)) });
  }
}

// The word pool: its facts and lore are server only. A run of words in pool order would only appear if the pool were bundled.
type PoolEntry = { word: string; does: string[]; shape: string; lore?: string[] };
const pool = (await import('@/server/deduce/data/pool.json')).default as unknown as PoolEntry[];
secrets.push({ what: 'word pool order', probe: JSON.stringify(pool.slice(200, 203).map((e) => e.word)).slice(1, -1) });
for (const entry of [pool[10], pool[500], pool[900], pool[1400]]) {
  if (!entry) continue;
  if (entry.shape.length >= 24) secrets.push({ what: `pool shape of ${entry.word}`, probe: entry.shape });
  const lore = entry.lore?.find((l) => l.length >= 24);
  if (lore) secrets.push({ what: `pool lore of ${entry.word}`, probe: probe(lore) });
}
const facts = (await import('@/server/worddata/facts.json')).default as { about: string };
const vocab = (await import('@/server/worddata/vocab.json')).default as { about: string };
secrets.push({ what: 'word facts', probe: probe(facts.about) });
secrets.push({ what: 'common word list', probe: probe(vocab.about) });

// The guard text banks: a few long template lines.
const { CORE, DETAIL } = await import('@/server/deduce/text/core');
const bankLines = [...Object.values(CORE).flatMap((group) => Object.values(group)), ...Object.values(DETAIL)]
  .flatMap((lines) => [...lines.clear, ...lines.veiled, ...lines.deep])
  .filter((line) => line.length >= 40 && !/[{[]/.test(line));
for (const line of bankLines.filter((_, i) => i % 25 === 0).slice(0, 12)) secrets.push({ what: 'guard text bank', probe: line });

for (const key of ['GEMINI_API_KEY', 'GROQ_API_KEY', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'SESSION_SECRET']) {
  const value = process.env[key];
  if (value && value.length >= 12) secrets.push({ what: `env ${key}`, probe: value });
}

const keyShapes: { what: string; re: RegExp }[] = [
  { what: 'Google API key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { what: 'Groq API key', re: /gsk_[0-9A-Za-z]{20,}/ },
  { what: 'AI prompt marker', re: /FACTS ABOUT THE WORD|Your secret word is/ },
];

const leaks: string[] = [];
for (const { path, text } of corpus) {
  for (const secret of secrets) if (text.includes(secret.probe)) leaks.push(`${secret.what} found in ${path}`);
  for (const shape of keyShapes) if (shape.re.test(text)) leaks.push(`${shape.what} found in ${path}`);
}

// Control: public text (a briefing) must be found, or the scan is looking in the wrong place.
const control = probe(fill(levels[1]!.briefing, brandVars(levels[1]!.world)));
if (!corpus.some(({ text }) => text.includes(control))) {
  console.error('Bundle check is broken: a public briefing was not found in the scanned files.');
  process.exit(2);
}

if (leaks.length) {
  console.error(`Bundle check FAILED: ${leaks.length} secret(s) reach the browser.`);
  for (const leak of leaks.slice(0, 40)) console.error(`  ${leak}`);
  process.exit(1);
}
console.log(`Bundle check passed: ${corpus.length} client files scanned for ${secrets.length} secrets and ${keyShapes.length} key patterns. Nothing secret reaches the browser (control: public briefing found).`);
