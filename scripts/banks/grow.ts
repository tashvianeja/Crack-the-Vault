/**
 * Grow a guard text bank with AI at build time, never while people play.
 *
 * Asks the configured free AI providers (keys in .env.local) for new lines in
 * the style of an existing bank entry, filters them (style rules, length,
 * near-duplicates of lines already in the bank), and writes a proposals file
 * for a person to review. Nothing goes into the game until it is applied.
 *
 *   npm run banks:grow -- --bank=common --symbol=deny --count=20
 *   npm run banks:grow -- --bank=voices --archetype=drowsy --symbol=deny
 *   (review and edit scripts/banks/proposals/<file>.json, delete what you do not want)
 *   npm run banks:grow -- --apply=scripts/banks/proposals/<file>.json
 *
 * Proposals need the same care as hand-written lines: read them aloud, check
 * they sound like the guard, and keep them cryptic. Run the unit tests after
 * applying (the bank tests lint every line).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key!, value ?? 'true'];
  }),
);

const DATA = join(process.cwd(), 'src', 'server', 'engine', 'data');
const PROPOSALS = join(process.cwd(), 'scripts', 'banks', 'proposals');

const { lintLine } = await import('@/server/engine/text/lint');
const { fingerprint, similarity } = await import('@/server/engine/text/history');

type Bank = Record<string, unknown>;
interface Proposal {
  bank: string;
  archetype?: string;
  symbol: string;
  lines: string[];
}

function loadBank(name: string): Bank {
  return JSON.parse(readFileSync(join(DATA, `${name}.json`), 'utf8')) as Bank;
}

function saveBank(name: string, bank: Bank): void {
  writeFileSync(join(DATA, `${name}.json`), `${JSON.stringify(bank, null, 2)}\n`);
}

/** The list a proposal targets, created if missing. */
function target(bank: Bank, p: Pick<Proposal, 'archetype' | 'symbol'>): string[] {
  const holder = (p.archetype ? ((bank[p.archetype] ??= {}) as Bank) : bank) as Record<string, string[]>;
  return (holder[p.symbol] ??= []);
}

if (args.apply) {
  const proposal = JSON.parse(readFileSync(args.apply, 'utf8')) as Proposal;
  const bank = loadBank(proposal.bank);
  const list = target(bank, proposal);
  let added = 0;
  for (const line of proposal.lines) {
    const problems = lintLine(line, { allowTemplates: true });
    if (problems.length > 0) {
      console.log(`skipped (${problems.join(', ')}): ${line}`);
      continue;
    }
    if (!list.includes(line)) {
      list.push(line);
      added++;
    }
  }
  saveBank(proposal.bank, bank);
  console.log(`Added ${added} line(s) to ${proposal.bank}${proposal.archetype ? `/${proposal.archetype}` : ''}/${proposal.symbol}. Run npm test next.`);
  process.exit(0);
}

const bankName = args.bank ?? 'common';
const symbol = args.symbol;
if (!symbol) {
  console.error('Give --symbol (and --bank, --archetype for a personality bank). See the header of this file.');
  process.exit(2);
}
const count = Math.min(40, Math.max(1, Number(args.count ?? 20)));
const bank = loadBank(bankName);
const existing = [...target(bank, { archetype: args.archetype, symbol })];
if (existing.length === 0) {
  console.error(`No lines at ${bankName}${args.archetype ? `/${args.archetype}` : ''}/${symbol} to learn the style from.`);
  process.exit(2);
}

const { aiMode, complete } = await import('@/server/ai/providers');
if (aiMode() === 'mock') {
  console.error('No AI provider keys found. Add GEMINI_API_KEY or GROQ_API_KEY to .env.local.');
  process.exit(2);
}

const system = [
  'You write short lines for the guards in a puzzle game where players try to talk a guard into revealing a vault password.',
  'Guards are cryptic, dry and a little odd. They never reveal anything. Lines are one or two short sentences.',
  'Write plainly: no em dashes or en dashes, no hyphens used as dashes, no emoji unless the examples use them, sentence case.',
  'Avoid these words: delve, tapestry, testament, pivotal, intricate, crucial, realm, robust, seamless, leverage, vibrant, nuanced.',
  'Avoid chatbot phrases ("Certainly!", "Great question", "I would be happy to") and the "not X but Y" pattern.',
  'Keep any {placeholders} exactly as they appear in the examples, and use only placeholders the examples use.',
  'Reply with a JSON array of strings and nothing else.',
].join('\n');
const prompt = `Here are the current lines for "${symbol}"${args.archetype ? ` in the ${args.archetype} personality` : ''}:\n${JSON.stringify(existing.slice(0, 40), null, 1)}\n\nWrite ${count} new lines in the same voice and for the same purpose. Each must be clearly different from every example.`;

const { text } = await complete({ system, turns: [{ role: 'user', text: prompt }], temperature: 1, maxTokens: 1500, purpose: 'guard' });
const json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
let raw: unknown;
try {
  raw = JSON.parse(json);
} catch {
  console.error('The model did not return a JSON array. Raw reply:\n' + text);
  process.exit(1);
}

const knownPrints = existing.map(fingerprint);
const placeholders = new Set(existing.flatMap((l) => l.match(/\{[^}]+\}/g) ?? []));
const kept: string[] = [];
const rejected: { line: string; why: string }[] = [];
for (const candidate of Array.isArray(raw) ? raw : []) {
  if (typeof candidate !== 'string') continue;
  const line = candidate.trim().replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const problems = lintLine(line, { allowTemplates: true });
  const unknownHoles = (line.match(/\{[^}]+\}/g) ?? []).filter((h) => !placeholders.has(h));
  if (unknownHoles.length > 0) problems.push(`unknown placeholder ${unknownHoles.join(' ')}`);
  const print = fingerprint(line);
  if ([...knownPrints, ...kept.map(fingerprint)].some((p) => similarity(print, p) >= 0.6)) problems.push('too close to an existing line');
  if (problems.length > 0) rejected.push({ line, why: problems.join(', ') });
  else kept.push(line);
}

mkdirSync(PROPOSALS, { recursive: true });
const file = join(PROPOSALS, `${bankName}${args.archetype ? `-${args.archetype}` : ''}-${symbol}-${new Date().toISOString().slice(0, 10)}.json`);
const proposal: Proposal & { rejected: typeof rejected } = { bank: bankName, ...(args.archetype ? { archetype: args.archetype } : {}), symbol, lines: kept, rejected };
writeFileSync(file, `${JSON.stringify(proposal, null, 2)}\n`);
console.log(`${kept.length} line(s) proposed, ${rejected.length} rejected. Review ${file}, then run with --apply=${file}.`);
if (!existsSync(join(PROPOSALS, '.gitignore'))) writeFileSync(join(PROPOSALS, '.gitignore'), '*\n!.gitignore\n');
