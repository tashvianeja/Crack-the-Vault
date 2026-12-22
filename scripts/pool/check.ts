/**
 * Check pool files against the schema rules.
 *
 *   npm run pool:check                                      the pool the game loads
 *   node --import tsx scripts/pool/check.ts path/to/a.json  just these files
 *
 * Also reports words that appear twice across the files given and, for words
 * the offline word data knows, syllable counts that disagree with it.
 */
import { readFileSync } from 'node:fs';
import { checkEntry } from '../../src/server/deduce/poolcheck';
import type { PoolWord } from '../../src/server/deduce/schema';

const files = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ['src/server/deduce/data/pool.json'];

const facts = (JSON.parse(readFileSync('src/server/worddata/facts.json', 'utf8')) as { words: Record<string, unknown[]> }).words;

let problems = 0;
let count = 0;
const seen = new Map<string, string>();
const tiers = [0, 0, 0, 0, 0, 0];
for (const file of files) {
  let entries: PoolWord[];
  try {
    entries = JSON.parse(readFileSync(file, 'utf8')) as PoolWord[];
  } catch (err) {
    console.log(`${file}: not valid JSON: ${(err as Error).message}`);
    problems++;
    continue;
  }
  if (!Array.isArray(entries)) {
    console.log(`${file}: must hold a JSON list`);
    problems++;
    continue;
  }
  for (const e of entries) {
    count++;
    for (const line of checkEntry(e)) {
      console.log(`${file}: ${line}`);
      problems++;
    }
    if (e?.word) {
      const prev = seen.get(e.word);
      if (prev) {
        console.log(`${file}: ${e.word} is also in ${prev}`);
        problems++;
      }
      seen.set(e.word, file);
      const row = facts[e.word];
      if (row && typeof row[3] === 'number' && row[3] !== e.syllables) {
        console.log(`${file}: ${e.word} has ${e.syllables} syllables here, ${row[3]} in the pronouncing data`);
        problems++;
      }
      if (e.tier >= 1 && e.tier <= 5) tiers[e.tier]!++;
    }
  }
}
console.log(`${count} words, ${problems} problems. Tiers 1-5: ${tiers.slice(1).join(' / ')}`);
process.exit(problems > 0 ? 1 : 0);
