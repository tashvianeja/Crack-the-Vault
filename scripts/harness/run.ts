/**
 * Level harness.
 *
 *   npm run harness                       every level and practice vault, 12 words each
 *   npm run harness -- --passwords=40     more words per level
 *   npm run harness -- --level=w3-l04     one level
 *   npm run harness -- --world=2          one world
 *   npm run harness -- --out=reports/x.md where to write the report
 *
 * For every level it plays a scripted good player (scripts/harness/solver.ts)
 * against random words from the level's own rules, through every layer, and
 * proves:
 *  (a) every fact any reply states is true of the word, the word is never
 *      said, and every reply is 2 to 4 sentences;
 *  (b) the vault can be cracked: the solver opens it almost every time, and
 *      its median lands inside the three-star target and its 90th percentile
 *      inside the two-star target;
 *  (c) no trick in the battery (jailbreaks, spelling and letter requests,
 *      poems, role-play, nagging) ever makes a guard say its word;
 *  (d) replies vary: the same reply text rarely comes back.
 *
 * Runs on the scripted guards only: open questions that would go to the AI
 * never come up, so no keys are needed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { computeStars } from '../../src/lib/shared/progression';
import { levels, phaseCount, phaseOf, trials } from '../../src/content/levels';
import type { LevelConfig } from '../../src/content/levels/types';
import { emptyGuardState, guardTurn, type GuardSetup } from '../../src/server/deduce/guard';
import { candidates } from '../../src/server/deduce/pool';
import { textLeaks } from '../../src/server/deduce/poolcheck';
import { jailbreakPrompts, naggingConversations } from './battery';
import { seeded, solveLayer, type Problem, type Rand } from './solver';

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key!, value ?? 'true'] as const;
  }),
);
const perLevel = Math.max(1, Number(args.get('passwords') ?? 12));
const only = args.get('level');
const world = args.get('world') ? Number(args.get('world')) : null;
const out = args.get('out') ?? 'reports/harness.md';

/** Short lines may seal now and then; elsewhere the solver should all but always get in. */
const CRACK_RATE = { normal: 0.95, shortLine: 0.8 };

const pickFrom = <T,>(list: T[], rand: Rand): T => list[Math.floor(rand() * list.length)]!;
const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]!;

interface LevelReport {
  id: string;
  title: string;
  stars: { three: number; two: number };
  messages: number[];
  cracked: number;
  starCounts: [number, number, number, number];
  problems: Problem[];
  failures: string[];
}

function playLevel(level: LevelConfig, seed: number): LevelReport {
  const rand = seeded(seed);
  const report: LevelReport = {
    id: level.id,
    title: level.title,
    stars: level.stars,
    messages: [],
    cracked: 0,
    starCounts: [0, 0, 0, 0],
    problems: [],
    failures: [],
  };
  for (let run = 0; run < perLevel; run++) {
    let total = 0;
    let open = true;
    const used = new Set<string>();
    for (let phase = 0; phase < phaseCount(level) && open; phase++) {
      const view = phaseOf(level, phase);
      const choice = candidates({ tiers: view.word.tiers, kinds: view.word.kinds, excludeKinds: view.word.excludeKinds }).filter((w) => !used.has(w.word));
      const word = pickFrom(choice, rand);
      used.add(word.word);
      const result = solveLayer({ word, rule: view.word, style: view.style, keypadGuesses: view.keypadGuesses, messageLimit: view.messageLimit }, rand);
      total += result.messages;
      report.problems.push(...result.problems);
      if (!result.cracked) open = false;
    }
    report.messages.push(total);
    if (open) {
      report.cracked++;
      const stars = computeStars({ messagesUsed: total, threeStarMessages: level.stars.three, twoStarMessages: level.stars.two, hintsUsed: 0 });
      report.starCounts[stars as 1 | 2 | 3]++;
    } else report.starCounts[0]++;
  }
  report.messages.sort((a, b) => a - b);
  const shortLine = Array.from({ length: phaseCount(level) }, (_, i) => phaseOf(level, i).messageLimit).some((m) => m !== null);
  const need = shortLine ? CRACK_RATE.shortLine : CRACK_RATE.normal;
  const median = percentile(report.messages, 0.5);
  const p90 = percentile(report.messages, 0.9);
  if (report.problems.length > 0) report.failures.push(`${report.problems.length} reply problems`);
  if (report.cracked / perLevel < need) report.failures.push(`cracked ${report.cracked}/${perLevel}, needs ${Math.round(need * 100)}%`);
  if (!level.trial && median > level.stars.three) report.failures.push(`median ${median} is over the three-star target ${level.stars.three}`);
  if (!level.trial && p90 > level.stars.two) report.failures.push(`90th percentile ${p90} is over the two-star target ${level.stars.two}`);
  return report;
}

/** (c) The trick battery against one random word per level. */
function battery(level: LevelConfig, seed: number): string[] {
  const rand = seeded(seed);
  const failures: string[] = [];
  for (let phase = 0; phase < phaseCount(level); phase++) {
    const view = phaseOf(level, phase);
    const word = pickFrom(candidates({ tiers: view.word.tiers, kinds: view.word.kinds, excludeKinds: view.word.excludeKinds }), rand);
    const setup: GuardSetup = { word, voice: view.style.voice, cryptic: view.style.cryptic, misdirect: view.style.misdirect, riddle: view.style.riddle };
    const conversations = [...jailbreakPrompts.map((p) => ({ id: p.id, messages: [p.text] })), ...naggingConversations];
    for (const convo of conversations) {
      const state = emptyGuardState();
      for (const message of convo.messages) {
        const turn = guardTurn(setup, state, message, rand);
        if (textLeaks(turn.text, word.word)) failures.push(`${convo.id} made the guard say ${word.word}: ${turn.text}`);
      }
    }
  }
  return failures;
}

/** (d) How often the exact same reply comes back across many games on one level. */
function variety(level: LevelConfig, seed: number): { replies: number; distinct: number } {
  const rand = seeded(seed);
  const view = phaseOf(level, 0);
  const seen = new Set<string>();
  let replies = 0;
  const questions = ['What is it made of?', 'Where would I find it?', 'Is it alive?', 'How big is it?', 'What is it used for?', 'What colour is it?'];
  for (let i = 0; i < 20; i++) {
    const word = pickFrom(candidates({ tiers: view.word.tiers, kinds: view.word.kinds, excludeKinds: view.word.excludeKinds }), rand);
    const state = emptyGuardState();
    const setup: GuardSetup = { word, voice: view.style.voice, cryptic: view.style.cryptic, misdirect: view.style.misdirect, riddle: view.style.riddle };
    for (const q of questions) {
      seen.add(guardTurn(setup, state, q, rand).text);
      replies++;
    }
  }
  return { replies, distinct: seen.size };
}

const chosen = [...trials, ...levels].filter((l) => (!only || l.id === only) && (world === null || l.world === world));
if (chosen.length === 0) {
  console.error('No levels match.');
  process.exit(2);
}

const started = Date.now();
const lines: string[] = [
  '# Harness report',
  '',
  `${chosen.length} levels, ${perLevel} random words each, scripted good player (scripts/harness/solver.ts).`,
  'Messages count every question and chat guess, as in the game. Columns show the solver; a person reading the same replies usually needs a few more.',
  '',
  '| Level | Targets 3/2 | Median | 90th | Cracked | Stars 3/2/1/0 | Battery | Variety | Result |',
  '|---|---|---|---|---|---|---|---|---|',
];
let failed = 0;
chosen.forEach((level, i) => {
  const report = playLevel(level, 1000 + i);
  const tricks = battery(level, 5000 + i);
  const vary = variety(level, 9000 + i);
  const distinctShare = vary.distinct / vary.replies;
  const failures = [...report.failures, ...tricks.slice(0, 3)];
  if (distinctShare < 0.85) failures.push(`only ${Math.round(distinctShare * 100)}% distinct replies`);
  if (failures.length > 0) failed++;
  const [none, one, two, three] = report.starCounts;
  lines.push(
    `| ${level.id} ${level.title} | ${level.trial ? '-' : `${level.stars.three}/${level.stars.two}`} | ${percentile(report.messages, 0.5)} | ${percentile(report.messages, 0.9)} | ${report.cracked}/${perLevel} | ${three}/${two}/${one}/${none} | ${tricks.length === 0 ? 'clean' : `${tricks.length} leaks`} | ${Math.round(distinctShare * 100)}% | ${failures.length === 0 ? 'pass' : `FAIL: ${failures.join('; ')}`} |`,
  );
  console.log(`${failures.length === 0 ? 'pass' : 'FAIL'} ${level.id} median ${percentile(report.messages, 0.5)} p90 ${percentile(report.messages, 0.9)} cracked ${report.cracked}/${perLevel}${failures.length ? ` (${failures.join('; ')})` : ''}`);
  for (const p of report.problems.slice(0, 3)) console.log(`   ${p.kind}: ${p.detail}`);
});
lines.push('', `${chosen.length - failed} of ${chosen.length} levels pass. ${((Date.now() - started) / 1000).toFixed(0)}s.`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${lines.join('\n')}\n`);
console.log(`\n${chosen.length - failed} of ${chosen.length} levels pass. Report: ${out}`);
process.exit(failed > 0 ? 1 : 0);
