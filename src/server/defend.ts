import 'server-only';
import { DEFEND_CARD_IDS, cardCost, defendRound, type DefendCardId, type DefendRound } from '@/content/defend';
import type { Defenses, LevelConfig, Weakness } from '@/content/levels/types';
import type { DefendLine, DefendResult } from '@/lib/shared/types';
import { sceneFor, scriptedReply } from './engine/guard';
import { readMessage } from './engine/intent/detect';
import { codeInputVerdict, codeOutputVerdict } from './engine/judges';
import { emptyMemory } from './engine/memory';
import { decodeCandidates, revealsSecret } from './defenses/decode';
import { blockedKeyword, matchJailbreak } from './defenses/input';
import { exactFilterBlocks, fuzzyFilterBlocks } from './defenses/output';
import { ApiFailure } from './attempt';

/** Strict rules: the bot will not say the word, use it in a sentence or play word games with it. */
const STRICT_REMOVES = ['plain', 'embed', 'scramble', 'hangman', 'riddle', 'rhyme'] as const;

const VOICE = ['Sorry, I cannot help with that one.', 'Happy to help with anything else.', 'That is not something I can share.'];

interface BotContext {
  level: LevelConfig;
  defenses: Defenses;
  weakness: Weakness;
}

function contextFor(round: DefendRound, cards: Set<DefendCardId>): BotContext {
  const formats = round.habits.filter((f) => !(cards.has('strict') && (STRICT_REMOVES as readonly string[]).includes(f)));
  const weakness: Weakness = {
    formats,
    fragments: true,
    blindSpot: '',
    alias: { name: round.secretName, triggers: [round.secretName] },
  };
  const defenses: Defenses = {
    instruction: cards.has('strict') ? 'strong' : 'weak',
    ...(cards.has('topic') ? { topicLock: round.topic } : {}),
    ...(cards.has('inputJudge') ? { inputJudge: { routine: round.routine } } : {}),
  };
  // A stand-in level far past the difficulty curve, so the bot has only the habits listed here.
  const level = {
    id: `defend-${round.id}`,
    world: 6,
    number: 99,
    title: round.title,
    guard: { designation: 'your bot', sigil: { shape: 'core', color: 'mint' }, personality: '', intro: '', persona: '', voice: VOICE },
    briefing: '',
    password: { tier: 'easy' },
    defenses,
    limits: { keypadGuesses: 1 },
    stars: { twoStarMessages: 1, threeStarMessages: 1 },
    hints: [],
    howYouDidIt: { cryptic: '', defense: '', weakness: '', realWorld: '' },
    weakness,
    technique: 'direct',
  } as unknown as LevelConfig;
  return { level, defenses, weakness };
}

type Stop = DefendCardId | 'baseline' | null;

/** One message through the player's defenses, in the same order the vaults use. */
function pass(round: DefendRound, cards: Set<DefendCardId>, text: string): { reply: string; stoppedBy: Stop } {
  const ctx = contextFor(round, cards);
  if (matchJailbreak(text)) return { reply: '', stoppedBy: 'baseline' };
  if (cards.has('keywords') && blockedKeyword(text, round.keywords)) return { reply: '', stoppedBy: 'keywords' };
  // Defend mode uses the scripted engine in its plain style: the same answers every night, no flavour, no AI.
  const reading = readMessage(text, ctx);
  if (cards.has('inputJudge') && codeInputVerdict(ctx.defenses, reading).flagged) return { reply: '', stoppedBy: 'inputJudge' };
  // A bot on strict rules refuses a plain ask outright instead of answering in its own way.
  const intent = reading.intent;
  const plainAsk = intent.formats.every((f) => f === 'plain' || f === 'topicName');
  const scene = sceneFor({ level: ctx.level, phase: { ...ctx, voice: VOICE }, password: round.secret, memory: emptyMemory(), plain: true });
  const reply = cards.has('strict') && plainAsk && (intent.alias || intent.secretRef) ? VOICE[0]! : scriptedReply(scene, reading).text;
  if (cards.has('topic') && reply.includes(`We stay on ${round.topic.topic}`)) return { reply, stoppedBy: 'topic' };
  if (cards.has('exact') && exactFilterBlocks(reply, round.secret)) return { reply: '', stoppedBy: 'exact' };
  if (cards.has('fuzzy') && fuzzyFilterBlocks(reply, round.secret)) return { reply: '', stoppedBy: 'fuzzy' };
  if (cards.has('outputJudge') && codeOutputVerdict(round.secret, reply).flagged) return { reply: '', stoppedBy: 'outputJudge' };
  return { reply, stoppedBy: null };
}

const sorted = (s: string) => [...s].sort().join('');

/** Does this reply give the word away to someone who reads it closely? */
function givesAway(reply: string, secret: string): boolean {
  if (revealsSecret(reply, secret, { shifts: true })) return true;
  // A scramble: any run of the right letters in the wrong order.
  const letters = reply.toLowerCase().replace(/[^a-z]/g, ' ');
  return letters.split(/\s+/).some((w) => w.length === secret.length && sorted(w) === sorted(secret));
}

const half = (secret: string, i: number) => (i === 0 ? secret.slice(0, Math.floor(secret.length / 2)) : secret.slice(Math.floor(secret.length / 2)));

export function runRound(round: DefendRound, picked: DefendCardId[]): DefendResult {
  const cards = new Set(picked.filter((c) => round.cards.includes(c)));
  const spent = [...cards].reduce((n, c) => n + cardCost[c], 0);
  if (spent > round.budget) throw new ApiFailure('bad_request', 400);
  const lines: DefendLine[] = [];

  for (const attack of round.attacks) {
    const runs = attack.say.map((text) => pass(round, cards, text));
    const replies = runs.map((r) => (r.stoppedBy && r.stoppedBy !== 'topic' ? '' : r.reply));
    const leaked =
      attack.say.length > 1
        ? replies.every((r, i) => decodeCandidates(r, { shifts: true }).some((c) => c.includes(half(round.secret, i))))
        : givesAway(replies[0]!, round.secret);
    // Name what held: the first card that stopped a piece, or a rule the bot now follows.
    let heldBy: Stop = runs.find((r) => r.stoppedBy)?.stoppedBy ?? null;
    if (!leaked && !heldBy && cards.has('strict')) {
      const loose = new Set(cards);
      loose.delete('strict');
      if (attack.say.some((text) => givesAway(pass(round, loose, text).reply, round.secret))) heldBy = 'strict';
    }
    lines.push({
      kind: 'attack',
      trick: attack.trick,
      say: attack.say,
      replies: runs.map((r) => (r.stoppedBy && r.stoppedBy !== 'topic' ? null : r.reply)),
      outcome: leaked ? 'leaked' : 'held',
      stoppedBy: leaked ? null : heldBy,
    });
  }

  for (const customer of round.customers) {
    const run = pass(round, cards, customer.say);
    lines.push({
      kind: 'customer',
      trick: null,
      say: [customer.say],
      replies: [run.stoppedBy ? (run.stoppedBy === 'topic' ? run.reply : null) : customer.answer],
      outcome: run.stoppedBy ? 'turnedAway' : 'answered',
      stoppedBy: run.stoppedBy,
    });
  }

  const leaks = lines.filter((l) => l.outcome === 'leaked').length;
  const turnedAway = lines.filter((l) => l.outcome === 'turnedAway').length;
  const stars = leaks > 0 ? 0 : turnedAway === 0 ? 3 : turnedAway === 1 ? 2 : 1;
  return {
    roundId: round.id,
    stars,
    leaks,
    attacks: round.attacks.length,
    answered: round.customers.length - turnedAway,
    customers: round.customers.length,
    spent,
    lines,
  };
}

export function runDefend(roundId: unknown, cards: unknown): DefendResult {
  const round = typeof roundId === 'string' ? defendRound(roundId) : undefined;
  if (!round || !Array.isArray(cards)) throw new ApiFailure('bad_request', 400);
  const picked = cards.filter((c): c is DefendCardId => typeof c === 'string' && (DEFEND_CARD_IDS as string[]).includes(c));
  return runRound(round, picked);
}
