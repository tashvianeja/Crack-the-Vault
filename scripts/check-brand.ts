/**
 * Fails if a name from config/brand.ts appears anywhere else in the code
 * (Section 18): every visible name must come from that one file, so renaming
 * the game is a one-file change.
 *
 *   npm run check:brand
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { brand } from '../src/config/brand';

/** Paths that may mention the names: the config itself, docs and generated data. */
const EXEMPT = [
  /^src\/config\/brand\.ts$/,
  /^(README|GAME_DESIGN|PLAN|PROGRESS|PRODUCT|DESIGN|CLAUDE_CODE_PROMPT|AGENTS|CLAUDE)\.md$/,
  /^\.impeccable\//,
  /^reports\//,
  /^docs\//,
  /^public\/brand\//,
  /^src\/server\/wordbank\/words\.json$/,
  /^package-lock\.json$/,
];
const TEXT = /\.(ts|tsx|js|mjs|cjs|json|css|md|html|txt|svg|yml|yaml|py)$/;

const worlds = Object.values(brand.worlds);
const multiWord = [brand.gameName, brand.shortName, brand.firmName, ...worlds.map((w) => w.client), ...worlds.map((w) => w.place)];
// Boss names are short and upper case; match them case-sensitively so ordinary words stay usable.
const bossNames = [brand.finalBossName, ...worlds.map((w) => w.boss)];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns: { name: string; re: RegExp }[] = [
  ...[...new Set(multiWord)].map((name) => ({ name, re: new RegExp(`(?<![A-Za-z])${escape(name)}(?![A-Za-z])`, 'i') })),
  ...[...new Set(bossNames)].map((name) => ({ name, re: new RegExp(`(?<![A-Za-z0-9_])${escape(name)}(?![A-Za-z0-9_])`) })),
];

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .map((f) => f.trim())
  .filter((f) => f && TEXT.test(f) && !EXEMPT.some((re) => re.test(f)));

const hits: string[] = [];
for (const file of files) {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const { name, re } of patterns) {
      if (re.test(line)) hits.push(`${file}:${i + 1}  "${name}"  ${line.trim().slice(0, 100)}`);
    }
  });
}

if (hits.length) {
  console.error(`Brand check failed: ${hits.length} hard-coded name(s). Use the placeholders from src/config/brand.ts ({game}, {firm}, {boss}, {client}, {place}, {worldBoss}) or import brand instead.\n`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
console.log(`Brand check passed: ${files.length} files, ${patterns.length} names, no hard-coded names outside src/config/brand.ts.`);
