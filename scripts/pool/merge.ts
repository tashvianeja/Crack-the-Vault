/**
 * Merge checked pool files into the one file the game loads.
 *
 *   node --import tsx scripts/pool/merge.ts <files...>
 *
 * Entries that fail the schema rules are skipped and listed. A word already in
 * the pool is replaced by the new entry. The result is sorted by tier, then word.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { checkEntry } from '../../src/server/deduce/poolcheck';
import type { PoolWord } from '../../src/server/deduce/schema';

const target = 'src/server/deduce/data/pool.json';
const files = process.argv.slice(2);
if (files.length === 0) {
  console.log('Give the files to merge.');
  process.exit(1);
}

const pool = new Map<string, PoolWord>();
if (existsSync(target)) for (const e of JSON.parse(readFileSync(target, 'utf8')) as PoolWord[]) pool.set(e.word, e);

let added = 0;
let skipped = 0;
for (const file of files) {
  for (const e of JSON.parse(readFileSync(file, 'utf8')) as PoolWord[]) {
    const problems = checkEntry(e);
    if (problems.length > 0) {
      skipped++;
      console.log(`skipped ${file}: ${problems.join('; ')}`);
      continue;
    }
    if (!pool.has(e.word)) added++;
    pool.set(e.word, e);
  }
}

const sorted = [...pool.values()].sort((a, b) => a.tier - b.tier || a.word.localeCompare(b.word));
// One entry per line keeps diffs readable.
writeFileSync(target, `[\n${sorted.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
console.log(`${added} added, ${skipped} skipped, ${sorted.length} in the pool.`);
