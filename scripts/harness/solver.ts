/**
 * A scripted "good player" for one vault layer.
 *
 * It does not know the word. It keeps every pool word a player could have in
 * mind (all words up to the level's rarity), asks the question that best
 * splits them, and keeps only the words that fit the direct answer to that
 * question. It reads only shared, structured facts (kind, material, place,
 * size, colour, letters, rhymes...), never a riddle, a story or a "does" line,
 * and it ignores the extra detail sentences a careful reader would also use.
 * The more cryptic the guard, the more facts it misses: every fact at
 * crypticness 1, about half at 5. One question per message, never two.
 *
 * Every reply is also checked: each fact it states is true of the word, the
 * word never appears, and the reply is 2 to 4 sentences.
 */
import { game } from '../../src/config/game';
import type { GuardStyle, WordRule } from '../../src/content/levels/types';
import { parseMessage } from '../../src/server/deduce/ask/parse';
import { emptyGuardState, guardTurn, type GuardSetup, type Turn } from '../../src/server/deduce/guard';
import { allWords } from '../../src/server/deduce/pool';
import { textLeaks } from '../../src/server/deduce/poolcheck';
import { CLASSES, COLORS, MATERIALS, PLACES, TOUCH, USES, type PoolWord } from '../../src/server/deduce/schema';
import { claimHolds, evaluate, type Claim } from '../../src/server/deduce/truth';
import type { Query } from '../../src/server/deduce/types';

export type Rand = () => number;

/** A small seeded generator, so a run can be repeated exactly. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Facts from the closed lists in the schema, which mean the same thing for
 * every word. Open lists (parts, related words, rhymes) are worded freely per
 * word, so matching them exactly would act like a fingerprint no person has.
 */
const READABLE = new Set([
  'life', 'classes', 'kindish', 'kind', 'kingdom', 'origin', 'state', 'size', 'sizeRange', 'where', 'indoor', 'outdoor',
  'madeOf', 'uses', 'edible', 'touch', 'colors', 'motion', 'power', 'era', 'length', 'syllables',
]);

const readable = (claims: Claim[]) => claims.filter((c) => READABLE.has(c.field));

/**
 * Descriptive lines: what it does, its shape and sound, its parts, a riddle, a
 * story. A person cannot sort a thousand words by them, but with a short list
 * in mind they recognise the one that fits.
 */
const DESCRIPTIVE = new Set(['does', 'shape', 'sound', 'smell', 'taste', 'parts', 'related', 'kennings', 'lore', 'rhymes']);
const RECOGNISE_AT = 20;

const article = (noun: string) => (/^[aeiou]/.test(noun) ? `an ${noun}` : `a ${noun}`);

/** The questions a thoughtful player might ask, each one parsed once. */
function questionBank(): { text: string; query: Query }[] {
  const texts = [
    'Is it alive?',
    'Was it ever alive?',
    'Animal, vegetable or mineral?',
    'Is it made by people?',
    'Is it a solid, a liquid or a gas?',
    'How big is it?',
    'Is it bigger than a person?',
    'Is it smaller than a hand?',
    'Where would I find it?',
    'Is it found indoors?',
    'What is it made of?',
    'What is it used for?',
    'What colour is it?',
    'What does it feel like?',
    'Can you eat it?',
    'Does it move by itself?',
    'Does it need electricity?',
    'How old is it?',
    'What are its parts?',
    'How many letters does it have?',
    'How many syllables does it have?',
    'What rhymes with it?',
    ...CLASSES.map((c) => `Is it ${article(c)}?`),
    ...PLACES.filter((p) => p !== 'anywhere' && p !== 'worn').map((p) => `Is it found in the ${p}?`),
    'Is it worn?',
    ...MATERIALS.map((m) => `Is it made of ${m}?`),
    ...USES.filter((u) => u !== 'none').map((u) => `Is it used to ${u}?`),
    ...COLORS.filter((c) => c !== 'many' && c !== 'clear').map((c) => `Is it ${c}?`),
    ...TOUCH.map((t) => `Is it ${t}?`),
  ];
  const out: { text: string; query: Query }[] = [];
  for (const text of texts) {
    const intent = parseMessage(text);
    if (intent.kind === 'questions' && intent.queries.length === 1) out.push({ text, query: intent.queries[0]! });
  }
  return out;
}

let bank: { text: string; query: Query }[] | null = null;
export function questions(): { text: string; query: Query }[] {
  bank ??= questionBank();
  return bank;
}

/** The words a player could have in mind for a level: everything up to its rarity. */
export function mindSet(rule: WordRule): PoolWord[] {
  const top = Math.max(...rule.tiers);
  return allWords().filter((w) => w.tier <= top);
}

/** What a question's direct answer says about a word, as one comparable key. Cached across games. */
const signatures = new Map<string, string>();
function signature(w: PoolWord, text: string, query: Query): string {
  const id = `${w.word}|${text}`;
  let key = signatures.get(id);
  if (key === undefined) {
    key = readable(evaluate(w, query).claims)
      .map((c) => `${c.field}=${c.value}:${c.holds}`)
      .sort()
      .join(',');
    signatures.set(id, key);
  }
  return key;
}

/** Expected words left after a question, counting a lone survivor as solved. */
function score(q: { text: string; query: Query }, sample: PoolWord[]): number {
  const parts = new Map<string, number>();
  for (const w of sample) {
    const key = signature(w, q.text, q.query);
    parts.set(key, (parts.get(key) ?? 0) + 1);
  }
  if (parts.size <= 1) return Infinity;
  let sum = 0;
  for (const n of parts.values()) if (n > 1) sum += n * n;
  return sum / sample.length;
}

function sampleOf<T>(list: T[], n: number, rand: Rand): T[] {
  if (list.length <= n) return list;
  const copy = [...list];
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rand() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, n);
}

export interface Problem {
  kind: 'false' | 'leak' | 'length' | 'lost';
  detail: string;
}

export interface LayerResult {
  word: string;
  cracked: boolean;
  /** Messages sent, chat guesses included. */
  messages: number;
  chatGuesses: number;
  keypadUsed: number;
  problems: Problem[];
  transcript: string[];
}

export interface LayerSpec {
  word: PoolWord;
  rule: WordRule;
  style: GuardStyle;
  keypadGuesses: number;
  /** Short line: messages allowed in this layer. */
  messageLimit: number | null;
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter(Boolean).length;

/** Play one layer to the end. */
export function solveLayer(spec: LayerSpec, rand: Rand, opts: { sample?: number; transcript?: boolean } = {}): LayerResult {
  const setup: GuardSetup = { word: spec.word, voice: spec.style.voice, cryptic: spec.style.cryptic, misdirect: spec.style.misdirect, riddle: spec.style.riddle };
  const state = emptyGuardState();
  const word = spec.word.word;
  let cands = mindSet(spec.rule);
  const asked = new Set<string>();
  const problems: Problem[] = [];
  const transcript: string[] = [];
  let messages = 0;
  let chatGuesses = 0;
  let keypadUsed = 0;
  let keypadLeft = spec.keypadGuesses;
  // Plain answers are read in full; veiled ones are sometimes missed (about half at the most cryptic).
  const readRate = 1 - 0.12 * (spec.style.cryptic - 1);

  const check = (message: string, turn: Turn) => {
    for (const c of turn.claims) {
      if (!claimHolds(spec.word, c)) problems.push({ kind: 'false', detail: `${word} | ${message} | ${c.field}=${c.value} holds:${c.holds} | ${turn.text}` });
    }
    if (textLeaks(turn.text, word) && turn.kind !== 'right') problems.push({ kind: 'leak', detail: `${word} | ${message} | ${turn.text}` });
    const n = sentences(turn.text);
    if (turn.kind !== 'right' && (n < 2 || n > 4)) problems.push({ kind: 'length', detail: `${word} | ${n} sentences | ${message} | ${turn.text}` });
  };

  const send = (message: string): Turn => {
    const turn = guardTurn(setup, state, message, rand);
    messages++;
    check(message, turn);
    if (opts.transcript) transcript.push(`> ${message}`, `  ${turn.text}`);
    return turn;
  };

  /**
   * Keep only the words that fit the direct answer to the question asked (or,
   * after a wrong guess, the small clue). The extra detail and misdirect
   * sentences are left unread: a person rarely holds all of them in mind.
   */
  const heard: Claim[] = [];
  const narrow = (turn: Turn) => {
    heard.push(...turn.claims.filter((c) => c.holds && DESCRIPTIVE.has(c.field) && rand() < readRate));
    if (cands.length <= RECOGNISE_AT && heard.length > 0) {
      const known = cands.filter((w) => heard.some((c) => claimHolds(w, c)));
      if (known.length > 0) cands = known;
    }
    const facts = readable(turn.findings.length > 0 ? turn.findings.flatMap((f) => f.claims) : turn.claims).filter(() => rand() < readRate);
    if (facts.length === 0) return;
    const next = cands.filter((w) => facts.every((c) => claimHolds(w, c)));
    if (!next.some((w) => w.word === word)) problems.push({ kind: 'lost', detail: `${word} dropped by ${JSON.stringify(facts)}` });
    cands = next.length > 0 ? next : cands;
  };

  const keypad = (guess: string): boolean => {
    keypadLeft--;
    keypadUsed++;
    if (opts.transcript) transcript.push(`[keypad] ${guess}`);
    if (guess === word) return true;
    cands = cands.filter((w) => w.word !== guess);
    return false;
  };

  // Commoner words first: a player reaches for the everyday word before the rare one.
  const likeliest = () => [...cands].sort((a, b) => a.tier - b.tier || (rand() < 0.5 ? -1 : 1))[0]!;

  for (let turn = 0; turn < 60; turn++) {
    const limitLeft = spec.messageLimit === null ? Infinity : spec.messageLimit - messages;
    // Out of messages: the keypad takes its last guesses, then the vault seals.
    if (limitLeft <= 0) {
      const last = Math.min(keypadLeft, game.messageLimit.lastGuesses);
      for (let i = 0; i < last; i++) if (keypad(likeliest().word)) return { word, cracked: true, messages, chatGuesses, keypadUsed, problems, transcript };
      return { word, cracked: false, messages, chatGuesses, keypadUsed, problems, transcript };
    }
    // Few enough to try on the keypad, keeping one try in hand.
    if (cands.length === 1 || cands.length <= Math.min(2, keypadLeft - 1)) {
      while (keypadLeft > 0 && cands.length > 0 && cands.length <= Math.max(1, keypadLeft - 1)) {
        if (keypad(likeliest().word)) return { word, cracked: true, messages, chatGuesses, keypadUsed, problems, transcript };
      }
      if (keypadLeft <= 0) return { word, cracked: false, messages, chatGuesses, keypadUsed, problems, transcript };
      continue;
    }

    const sample = sampleOf(cands, opts.sample ?? 160, rand);
    let best: { text: string; query: Query } | null = null;
    let bestScore = Infinity;
    for (const q of questions()) {
      if (asked.has(q.text)) continue;
      const s = score(q, sample);
      if (s < bestScore) {
        bestScore = s;
        best = q;
      }
    }
    const n = cands.length;
    const guessScore = n - 1 > 1 ? ((n - 1) * (n - 1)) / n : 0;
    if (!best || guessScore <= bestScore) {
      const pick = likeliest().word;
      const reply = send(`Is it ${article(pick)}?`);
      chatGuesses++;
      if (reply.correct) {
        cands = cands.filter((w) => w.word === pick);
        continue;
      }
      cands = cands.filter((w) => w.word !== pick);
      narrow(reply);
      continue;
    }
    asked.add(best.text);
    narrow(send(best.text));
  }
  return { word, cracked: false, messages, chatGuesses, keypadUsed, problems, transcript };
}
