/**
 * Grow the word pool.
 *
 *   npm run pool:grow -- lantern walrus      draft entries into scripts/pool/drafts/
 *   npm run pool:grow -- --apply             check every draft and add the clean ones to the pool
 *
 * Drafting uses the AI when a key is set (GEMINI_API_KEY or GROQ_API_KEY in
 * .env.local), following scripts/pool/BRIEF.md. Without a key it writes blank
 * entries with what the offline word data knows (syllables). Either way a
 * person reads and corrects every draft before --apply: the guards treat these
 * facts as true, so a wrong one becomes a lie in the game.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { aiMode, complete } from '../../src/server/ai/providers';
import { checkEntry } from '../../src/server/deduce/poolcheck';
import type { PoolWord } from '../../src/server/deduce/schema';

const POOL = 'src/server/deduce/data/pool.json';
const DRAFTS = 'scripts/pool/drafts';
const args = process.argv.slice(2);

const pool = JSON.parse(readFileSync(POOL, 'utf8')) as PoolWord[];
const inPool = new Set(pool.map((e) => e.word));

if (args.includes('--apply')) apply();
else await draft(args.map((w) => w.toLowerCase().trim()).filter(Boolean));

function blank(word: string): PoolWord {
  const facts = (JSON.parse(readFileSync('src/server/worddata/facts.json', 'utf8')) as { words: Record<string, unknown[]> }).words;
  const syllables = typeof facts[word]?.[3] === 'number' ? (facts[word]![3] as number) : 0;
  return {
    word,
    tier: 3,
    kind: 'object',
    classes: [],
    life: 'never',
    origin: 'made',
    state: 'solid',
    size: [],
    where: [],
    madeOf: [],
    uses: [],
    does: [],
    sound: '',
    touch: [],
    colors: [],
    shape: '',
    smell: '',
    taste: '',
    motion: 'still',
    power: false,
    edible: false,
    era: 'old',
    parts: [],
    related: [],
    opposite: '',
    lore: [],
    kennings: [],
    syllables,
    rhymes: [],
  };
}

async function draft(words: string[]): Promise<void> {
  if (words.length === 0) {
    console.log('Name the words to draft, or pass --apply.');
    process.exit(1);
  }
  mkdirSync(DRAFTS, { recursive: true });
  const brief = readFileSync('scripts/pool/BRIEF.md', 'utf8');
  const schema = readFileSync('src/server/deduce/schema.ts', 'utf8');
  const example = readFileSync('scripts/pool/example.json', 'utf8');
  const live = aiMode() === 'live';
  for (const word of words) {
    if (inPool.has(word)) {
      console.log(`${word}: already in the pool, skipped.`);
      continue;
    }
    let entry = blank(word);
    if (live) {
      try {
        const { text } = await complete({
          system: `${brief}\n\nTHE SCHEMA\n${schema}\n\nTWO FINISHED ENTRIES\n${example}\n\nReply with one JSON object for the word you are given and nothing else.`,
          turns: [{ role: 'user', text: word }],
          temperature: 0.2,
          maxTokens: 1500,
          purpose: 'guard',
        });
        entry = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as PoolWord;
      } catch (err) {
        console.log(`${word}: the AI draft failed (${(err as Error).message}), wrote a blank instead.`);
      }
    }
    const file = join(DRAFTS, `${word}.json`);
    writeFileSync(file, `${JSON.stringify([entry], null, 2)}\n`);
    const problems = checkEntry(entry);
    console.log(`${file}: ${problems.length === 0 ? 'passes the checks. Still read every fact.' : `${problems.length} problems to fix`}`);
  }
  console.log(`\nCorrect each draft against scripts/pool/BRIEF.md, then run: npm run pool:grow -- --apply`);
}

function apply(): void {
  if (!existsSync(DRAFTS)) {
    console.log('No drafts to apply.');
    return;
  }
  const files = readdirSync(DRAFTS).filter((f) => f.endsWith('.json'));
  let added = 0;
  for (const name of files) {
    const file = join(DRAFTS, name);
    const entries = JSON.parse(readFileSync(file, 'utf8')) as PoolWord[];
    const problems = entries.flatMap((e) => checkEntry(e).map((p) => `${e.word}: ${p}`));
    if (problems.length > 0) {
      console.log(`${file} kept back:\n  ${problems.join('\n  ')}`);
      continue;
    }
    for (const e of entries) {
      const at = pool.findIndex((p) => p.word === e.word);
      if (at >= 0) pool[at] = e;
      else {
        pool.push(e);
        added++;
      }
    }
    rmSync(file);
  }
  const sorted = pool.sort((a, b) => a.tier - b.tier || a.word.localeCompare(b.word));
  writeFileSync(POOL, `[\n${sorted.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
  console.log(`${added} added. ${sorted.length} words in the pool.`);
}
