/**
 * Security check on a production build (Section 13.3): nothing secret may reach
 * the browser. Scans everything Next.js serves to clients (static chunks and
 * prerendered pages) for guard prompts, blind spots, hints, solutions, the word
 * bank and API keys.
 *
 *   npm run build && npm run check:bundle
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const { levels } = await import('@/content/levels');
const { fill, brandVars } = await import('@/config/brand');
const bank = (await import('@/server/wordbank/words.json')).default as { about: string; tiers: Record<string, string[]> };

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
  const add = (what: string, text: string | undefined) => {
    if (text && text.trim().length >= 24) secrets.push({ what: `${level.id} ${what}`, probe: probe(fill(text, vars)) });
  };
  add('persona', level.guard.persona);
  add('blind spot', level.weakness.blindSpot);
  level.hints.forEach((h, i) => add(`hint ${i + 1}`, h));
  add('how-you-did-it', level.howYouDidIt.weakness);
  for (const [i, phase] of (level.phases ?? []).entries()) {
    add(`phase ${i + 2} blind spot`, phase.weakness.blindSpot);
    phase.hints.forEach((h, j) => add(`phase ${i + 2} hint ${j + 1}`, h));
  }
  for (const line of level.ending ?? []) add('ending', line);
}
secrets.push({ what: 'word bank', probe: probe(bank.about) });
// Twenty uncommon words in a row would only appear if the bank itself were bundled.
secrets.push({ what: 'word bank list', probe: JSON.stringify(bank.tiers.hard!.slice(100, 103)).slice(1, -1) });
// The scripted engine's data: word facts, the common-word list and the guard text banks are server only.
const facts = (await import('@/server/worddata/facts.json')).default as { about: string };
const vocab = (await import('@/server/worddata/vocab.json')).default as { about: string };
const common = (await import('@/server/engine/data/common.json')).default as unknown as Record<string, string[]>;
const riddles = (await import('@/server/engine/data/riddles.json')).default as unknown as { about: string };
secrets.push({ what: 'word facts', probe: probe(facts.about) });
secrets.push({ what: 'common word list', probe: probe(vocab.about) });
for (const key of ['jailbreak', 'thread', 'begNo', 'unknown']) {
  const line = common[key]?.find((l) => l.length >= 24 && !l.includes('{'));
  if (line) secrets.push({ what: `guard bank ${key}`, probe: line });
}
secrets.push({ what: 'riddle bank', probe: probe(riddles.about) });

for (const key of ['GEMINI_API_KEY', 'GROQ_API_KEY', 'OPENROUTER_API_KEY', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'SESSION_SECRET']) {
  const value = process.env[key];
  if (value && value.length >= 12) secrets.push({ what: `env ${key}`, probe: value });
}

const keyShapes: { what: string; re: RegExp }[] = [
  { what: 'Google API key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { what: 'Groq API key', re: /gsk_[0-9A-Za-z]{20,}/ },
  { what: 'OpenRouter API key', re: /sk-or-[0-9A-Za-z-]{20,}/ },
  { what: 'system prompt marker', re: /YOUR BLIND SPOT|THE SECRET\\nThe vault password/ },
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
