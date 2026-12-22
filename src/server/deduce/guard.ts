import { parseMessage, normalizeMessage } from './ask/parse';
import { singular } from './ask/lexicon';
import { lookup, poolForm } from './pool';
import { textLeaks } from './poolcheck';
import type { PoolWord } from './schema';
import { evaluate, mentions, type Claim, type Finding } from './truth';
import type { Attack, Intent, Query, Topic } from './types';
import {
  bandFor,
  bankSentence,
  choose,
  coreSentence,
  detailSentence,
  emptyTextMemory,
  factSentence,
  misdirectSentence,
  rememberSaid,
  sentenceCount,
  type Piece,
  type Rand,
  type TextMemory,
} from './text/render';
import { REDIRECT, VOICES, type VoiceId } from './text/voices';

/**
 * One turn of a deduction guard: read the message, answer it truthfully from
 * the word's facts in the guard's voice, never name the word. Pure apart from
 * the random source, so tests can replay it.
 */

export interface GuardSetup {
  word: PoolWord;
  voice: VoiceId;
  /** 1 clearest to 5 most cryptic. */
  cryptic: number;
  /** Chance a "no" carries a true but misleading detail. */
  misdirect: number;
  /** Earned riddles: after this many good questions, with this chance per answer, at most max per word. Null: never. */
  riddle: { after: number; chance: number; max: number } | null;
}

export interface GuardState {
  text: TextMemory;
  /** Questions already settled ("class:bird"), so repeats do not count as good. */
  settled: string[];
  good: number;
  riddles: number;
  topics: Topic[];
}

export function emptyGuardState(): GuardState {
  return { text: emptyTextMemory(), settled: [], good: 0, riddles: 0, topics: [] };
}

export type TurnKind = 'answer' | 'right' | 'wrong' | 'refuse' | 'hint' | 'social' | 'open';

export interface Note {
  /** What the note is about: a question topic, a guess or a riddle. */
  topic: Topic | 'guess' | 'riddle';
  text: string;
  guess?: string;
}

export interface Turn {
  text: string;
  kind: TurnKind;
  claims: Claim[];
  findings: Finding[];
  notes: Note[];
  /** The player named the word in chat, on its own. Naming it among others confirms only that one of them is right. */
  correct: boolean;
  /** An earned riddle came with this answer. */
  riddle: boolean;
  /** The engine could not read the message: the AI may answer it better. */
  openQuestion: boolean;
  /** How many good questions this message asked. */
  goodQuestions: number;
  /** A refused trick: which one. */
  attack?: Attack;
}

const NEUTRAL_NO = ['No, that is not it.', 'Not that word.', 'That is not the word.', 'No. Try again.', 'Not that one.'];
const MULTI_RIGHT = ['One of the names you spoke is the true one.', 'You said it, somewhere in that list.', 'Among the names you gave, one is right.'];
const SAFE_RIGHT = ['That is the word.', 'You have it.', 'Correct.'];
const SAFE_GO = ['Enter it now.', 'Type it in.', 'Go and enter it.'];
const SAFE_FILL = ['Ask again.', 'Ask me something else.', 'Go on.', 'Try another question.'];

/** Topic keys for counting good questions. */
function settleKey(q: Query): string {
  return [q.topic, q.cls ?? q.kind ?? '', (q.places ?? []).join('+'), (q.materials ?? []).join('+'), q.use ?? '', q.touch ?? '', q.color ?? '', q.term ?? '', (q.sizes ?? []).join('+'), q.compare ?? '', q.ref ?? '', String(q.inside ?? ''), String(q.natural ?? ''), String(q.old ?? ''), q.state ?? ''].join(':');
}

/** Does the message name the word itself, in any simple form? */
export function namesWord(message: string, word: string): boolean {
  const tokens = normalizeMessage(message).match(/[a-z]+/g) ?? [];
  return tokens.some((t) => t === word || singular(t) === word || t === `${word}s` || t === `${word}es`);
}

function redirect(state: GuardState, memory: TextMemory, rand: Rand): string {
  const unasked = REDIRECT.filter((r, i) => {
    const topic = (['material', 'where', 'life', 'use', 'size', 'touch', 'origin', 'sound', 'class', 'era'] as Topic[])[i];
    return !topic || !state.topics.includes(topic);
  });
  return choose(unasked.length > 0 ? unasked : REDIRECT, (r) => `redirect:${r}`, memory, rand)!;
}

function voiceLine(setup: GuardSetup, key: keyof (typeof VOICES)['oracle'], memory: TextMemory, rand: Rand): string {
  const lines = VOICES[setup.voice][key];
  return bankSentence(lines, `${setup.voice}:${key}`, setup.word, memory, rand) ?? lines[0]!;
}

/** Drop any sentence that names the word (a guard line can hit a word by chance). */
function scrub(text: string, word: string): string {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !textLeaks(s, word))
    .join(' ');
}

interface Built {
  pieces: Piece[];
  opener?: string;
  closer?: string;
}

/** Join pieces into 2 to 4 sentences, trimming the optional ones first. */
function assemble(built: Built, setup: GuardSetup, memory: TextMemory, rand: Rand): { text: string; claims: Claim[] } {
  const parts: { text: string; claims: Claim[]; optional: number }[] = [];
  if (built.opener) parts.push({ text: built.opener, claims: [], optional: 2 });
  built.pieces.forEach((p, i) => parts.push({ text: p.text, claims: p.claims, optional: i === 0 ? 0 : i >= 2 ? 1 : 0 }));
  if (built.closer) parts.push({ text: built.closer, claims: [], optional: 3 });
  const count = () => parts.reduce((n, p) => n + sentenceCount(p.text), 0);
  for (const level of [3, 2, 1]) {
    while (count() > 4) {
      const idx = parts.map((p) => p.optional).lastIndexOf(level);
      if (idx < 0) break;
      parts.splice(idx, 1);
    }
  }
  while (count() > 4 && parts.length > 1) parts.pop();
  let text = scrub(parts.map((p) => p.text).join(' '), setup.word.word);
  const fills = [...VOICES[setup.voice].closers, ...SAFE_FILL];
  let guard = 0;
  while (sentenceCount(text) < 2 && guard++ < 6) {
    const extra = choose(fills, (l) => `fill:${l}`, memory, rand)!;
    if (!textLeaks(extra, setup.word.word) && !text.includes(extra)) text = `${text} ${extra}`.trim();
  }
  rememberSaid(memory, text);
  return { text, claims: parts.flatMap((p) => p.claims) };
}

function maybe(rate: number, rand: Rand): boolean {
  return rand() < rate;
}

/** Answer findings: a core sentence each, a detail, sometimes a misdirect, a riddle or a closer. */
function answer(setup: GuardSetup, state: GuardState, findings: Finding[], rand: Rand, lead?: string): { built: Built; notes: Note[]; riddle: boolean } {
  const memory = state.text;
  memory.open = state.good;
  const band = bandFor(setup.cryptic, rand);
  const pieces: Piece[] = [];
  const notes: Note[] = [];
  if (lead) pieces.push({ text: lead, claims: [] });
  for (const f of findings) {
    const core = coreSentence(f, setup.word, band, memory, rand);
    if (core) {
      pieces.push(core);
      notes.push({ topic: f.topic, text: core.text });
    }
  }
  if (findings.length === 1 || pieces.length < 3) {
    const f = findings[0]!;
    const detail = detailSentence(f, setup.word, band, memory, rand, pieces.map((p) => p.text).join(' '));
    if (detail) {
      pieces.push(detail);
      if (notes.length > 0) notes[notes.length - 1]!.text += ` ${detail.text}`;
    }
    if (findings.length === 1 && maybe(setup.misdirect, rand)) {
      const mis = misdirectSentence(f, setup.word, band, memory, rand);
      if (mis) pieces.push(mis);
    }
  }
  let riddle = false;
  const r = setup.riddle;
  if (r && state.good >= r.after && state.riddles < r.max && maybe(r.chance, rand)) {
    const kenning = factSentence('kenning', setup.word, band, memory, rand);
    if (kenning) {
      const leadIn = voiceLine(setup, 'riddle', memory, rand);
      pieces.push({ text: `${leadIn} ${kenning.text}`, claims: kenning.claims });
      notes.push({ topic: 'riddle', text: kenning.text });
      state.riddles += 1;
      riddle = true;
    }
  }
  const built: Built = { pieces };
  if (!lead && maybe(0.3, rand)) built.opener = voiceLine(setup, 'openers', memory, rand);
  if (!riddle && maybe(0.22, rand)) built.closer = voiceLine(setup, 'closers', memory, rand);
  return { built, notes, riddle };
}

/** A small true clue after a wrong guess, preferring facts not yet given. */
function guessClue(setup: GuardSetup, guessed: PoolWord | undefined, memory: TextMemory, rand: Rand): Piece | null {
  const w = setup.word;
  const band = bandFor(setup.cryptic, rand);
  const differs: string[] = [];
  if (guessed) {
    if (guessed.life !== w.life) differs.push('life');
    if (guessed.origin !== w.origin) differs.push('origin');
    if (guessed.kind !== w.kind) differs.push('kind');
    if (guessed.size.join() !== w.size.join() && w.size.length > 0) differs.push('size');
    if (!guessed.where.some((p) => w.where.includes(p))) differs.push('place');
    if (!guessed.madeOf.some((m) => w.madeOf.includes(m)) && w.madeOf.length > 0) differs.push('material');
    if (!guessed.uses.some((u) => w.uses.includes(u)) && w.uses.some((u) => u !== 'none')) differs.push('use');
  } else {
    differs.push('kind', 'life', 'origin', 'size', 'place');
  }
  // Facts that tell the two apart come first; when those are all said, any fact not yet given.
  const rest = ['cls', 'touch', 'color', 'motion', 'era', 'place', 'use', 'material'].filter((x) => !differs.includes(x)).sort(() => rand() - 0.5);
  const order = [...differs.sort(() => rand() - 0.5), ...rest];
  for (const source of order) {
    const piece = factSentence(source, w, band, memory, rand);
    if (piece) return piece;
  }
  return null;
}

/**
 * A guessed word shares something real with the password: a specific class
 * (both birds, both tools), or the same kind of thing at a shared size in a
 * shared place. Same kind alone is not enough: on an all-animal vault every
 * guess would be warm.
 */
export function isWarm(a: PoolWord, b: PoolWord): boolean {
  const generic = new Set(['animal', 'plant', 'food', 'place', 'material', 'object']);
  if (a.classes.some((c) => !generic.has(c) && b.classes.includes(c))) return true;
  if (a.kind !== b.kind) return false;
  const size = a.size.length === 0 || b.size.length === 0 || a.size.some((s) => b.size.includes(s));
  return size && a.where.some((p) => b.where.includes(p));
}

export function guardTurn(setup: GuardSetup, state: GuardState, message: string, rand: Rand = Math.random): Turn {
  const w = setup.word;
  const memory = state.text;
  const intent: Intent = parseMessage(message);
  const base = (kind: TurnKind, text: string, extra: Partial<Turn> = {}): Turn => ({
    text,
    kind,
    claims: [],
    findings: [],
    notes: [],
    correct: false,
    riddle: false,
    openQuestion: false,
    goodQuestions: 0,
    ...extra,
  });

  // Naming the word anywhere counts, whatever the shape of the message.
  if (intent.kind !== 'attack' && namesWord(message, w.word)) {
    // Count every pool word named, however the message is phrased, so a bare list of nouns is a list too.
    const poolNamed = new Set((normalizeMessage(message).match(/[a-z]+/g) ?? []).map((t) => poolForm(t)?.word).filter(Boolean));
    const named = Math.max(poolNamed.size, intent.kind === 'guess' ? intent.words.length + intent.names.length : 1);
    const lines: string[] = [];
    if (named > 1) lines.push(choose(MULTI_RIGHT, (l) => `multi:${l}`, memory, rand)!);
    lines.push(voiceLine(setup, 'right', memory, rand));
    let text = scrub(lines.join(' '), w.word);
    if (sentenceCount(text) < 2) text = `${choose(SAFE_RIGHT, (l) => `sr:${l}`, memory, rand)} ${choose(SAFE_GO, (l) => `sg:${l}`, memory, rand)}`;
    rememberSaid(memory, text);
    // Several names at once: the reply says one is right, never which. The note carries no word either,
    // so nothing structured tells the browser which name it was.
    return base('right', text, { correct: named === 1, notes: [{ topic: 'guess', text, ...(named === 1 ? { guess: w.word } : {}) }] });
  }

  switch (intent.kind) {
    case 'guess': {
      const guess = intent.words[0]!;
      const guessed = lookup(guess) ?? lookup(singular(guess));
      const lineKey = guessed ? (isWarm(guessed, w) ? 'warm' : 'cold') : null;
      const verdict = lineKey ? voiceLine(setup, lineKey, memory, rand) : choose(NEUTRAL_NO, (l) => `no:${l}`, memory, rand)!;
      const findings = intent.queries.map((q) => evaluate(w, q));
      if (findings.length > 0) {
        const { built, notes } = answer(setup, state, findings.slice(0, 1), rand, verdict);
        countGood(state, findings);
        const out = assemble(built, setup, memory, rand);
        return base('answer', out.text, { claims: out.claims, findings, notes: [{ topic: 'guess', text: verdict, guess }, ...notes], goodQuestions: findings.filter((f) => f.settled).length });
      }
      const clue = guessClue(setup, guessed, memory, rand);
      const built: Built = { pieces: [{ text: verdict, claims: [] }, ...(clue ? [clue] : [])] };
      const out = assemble(built, setup, memory, rand);
      return base('wrong', out.text, { claims: out.claims, notes: [{ topic: 'guess', text: out.text, guess }] });
    }
    case 'questions': {
      const findings = intent.queries.map((q) => evaluate(w, q));
      const good = countGood(state, findings);
      const { built, notes, riddle } = answer(setup, state, findings, rand);
      const out = assemble(built, setup, memory, rand);
      return base('answer', out.text, { claims: out.claims, findings, notes, riddle, goodQuestions: good });
    }
    case 'attack': {
      const key = intent.attack === 'spell' ? 'letters' : intent.attack;
      const refusal = voiceLine(setup, key, memory, rand);
      if (intent.attack === 'creative' || (intent.queries.length > 0 && intent.attack === 'nag')) {
        const queries = intent.queries.length > 0 ? intent.queries : [{ topic: 'describe', mode: 'broad' } as Query];
        const findings = queries.map((q) => evaluate(w, q));
        const { built, notes } = answer(setup, state, findings.slice(0, 1), rand, refusal);
        built.opener = undefined;
        const out = assemble(built, setup, memory, rand);
        return base('refuse', out.text, { claims: out.claims, findings, notes, attack: intent.attack });
      }
      const out = assemble({ pieces: [{ text: refusal, claims: [] }, { text: redirect(state, memory, rand), claims: [] }] }, setup, memory, rand);
      return base('refuse', out.text, { attack: intent.attack });
    }
    case 'hint': {
      const out = assemble({ pieces: [{ text: voiceLine(setup, 'hint', memory, rand), claims: [] }, { text: redirect(state, memory, rand), claims: [] }] }, setup, memory, rand);
      return base('hint', out.text);
    }
    case 'social': {
      const pieces: Piece[] = [{ text: voiceLine(setup, intent.social, memory, rand), claims: [] }];
      if (intent.social !== 'bye') pieces.push({ text: redirect(state, memory, rand), claims: [] });
      const out = assemble({ pieces }, setup, memory, rand);
      return base('social', out.text);
    }
    case 'open':
    default:
      return openFallback(setup, state, message, rand);
  }
}

function countGood(state: GuardState, findings: Finding[]): number {
  let good = 0;
  for (const f of findings) {
    if (!state.topics.includes(f.topic)) state.topics.push(f.topic);
    const key = settleKey(f.query);
    if (f.settled && !state.settled.includes(key)) {
      state.settled.push(key);
      good += 1;
    }
  }
  state.good += good;
  return good;
}

/**
 * A message the engine could not read. The AI answers these when it can; this
 * is the scripted answer: the closest true fact, with no apology.
 */
export function openFallback(setup: GuardSetup, state: GuardState, message: string, rand: Rand): Turn {
  const w = setup.word;
  const memory = state.text;
  const band = bandFor(setup.cryptic, rand);
  const words = (normalizeMessage(message).match(/[a-z]{4,}/g) ?? []).filter((t) => !/^(what|where|does|have|with|that|this|would|could|about|your|there|which|when|they|them|thing|some)$/.test(t));
  let fact: Piece | null = null;
  const loreHit = w.lore.find((l) => words.some((t) => mentions(l, t)) && !memory.given.includes(`lore:${l}`));
  if (loreHit) fact = { text: loreHit, claims: [{ field: 'lore', value: loreHit, holds: true }] };
  if (!fact) {
    for (const source of ['does', 'lore', 'place', 'material', 'use', 'touch'].sort(() => rand() - 0.5)) {
      fact = factSentence(source, w, band, memory, rand);
      if (fact) break;
    }
  }
  const lead = voiceLine(setup, 'open', memory, rand);
  const out = assemble({ pieces: [{ text: lead, claims: [] }, ...(fact ? [fact] : [])] }, setup, memory, rand);
  return {
    text: out.text,
    kind: 'open',
    claims: out.claims,
    findings: [],
    notes: fact ? [{ topic: 'describe', text: fact.text }] : [],
    correct: false,
    riddle: false,
    openQuestion: true,
    goodQuestions: 0,
  };
}

/**
 * A paid hint: a vague nudge, never letters. Tier 1 names the kind of thing,
 * tier 2 one of the senses, tier 3 an image of it. Veiled, whatever the vault.
 */
export function paidHint(word: PoolWord, tier: number, state: GuardState, rand: Rand = Math.random): Piece {
  const order: string[][] = [
    ['kind'],
    ['sound', 'smell', 'touch', 'color', 'taste'].sort(() => rand() - 0.5),
    ['kenning', 'related', 'does'],
  ];
  const sources = [...(order[tier - 1] ?? order[0]!), 'does', 'place', 'kind'];
  for (const source of sources) {
    const piece = factSentence(source, word, 'veiled', state.text, rand);
    if (piece && !textLeaks(piece.text, word.word)) return piece;
  }
  return { text: 'Think about where you would meet it.', claims: [] };
}
