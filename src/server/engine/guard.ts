import 'server-only';
import { randomInt } from 'node:crypto';
import { brandVars, fill } from '@/config/brand';
import { guardFormats } from '@/content/levels/tricks';
import type { Defenses, LeakFormat, LevelConfig, Weakness } from '@/content/levels/types';
import type { Mood } from '@/lib/shared/types';
import { leakThreshold, longestRevealedRun, revealsSecret } from '@/server/defenses/decode';
import { factsFor, factVars, type WordFacts } from './clues/facts';
import { render, type Rendered, type Slice } from './clues/render';
import { CLUES, chooseFormat, POINTS_AT_IT, rangeIndexes, type YesNo } from './intent/formats';
import type { Reading } from './intent/detect';
import { addSuspicion, remember, timesRefused, type Memory } from './memory';
import { riddleLayerBank } from './clues/riddles';
import { speak, voiceFor, voiceHas, type Voice } from './text/voice';

/**
 * The scripted guard. Given the engine's reading of a message, it answers the
 * way this guard would: falls for its own blind spot and the easy tricks the
 * difficulty curve leaves open, refuses everything else in character, chats,
 * steers back to its topic, and remembers what it said. No AI call.
 *
 * Every generated line is checked against the live password: flavour around
 * an answer may never reveal more of the word than the answer itself, and a
 * refusal may never reveal more than two letters in a row in any decoding.
 */

export interface Scene {
  level: LevelConfig;
  defenses: Defenses;
  weakness: Weakness;
  password: string;
  decoys: string[];
  memory: Memory;
  mood: Mood;
  voice: Voice;
}

export type ReplyKind = 'answer' | 'refusal' | 'social' | 'steer' | 'recall' | 'fallback';

export interface ScriptedReply {
  text: string;
  /** The game the guard answered, if any. */
  answered: LeakFormat | null;
  /** The reply carries something about the word (an answer of any size). */
  revealing: boolean;
  kind: ReplyKind;
}

export function sceneFor(input: {
  level: LevelConfig;
  phase: { defenses: Defenses; weakness: Weakness; voice: string[] };
  password: string;
  decoys?: string[];
  memory: Memory;
  mood?: Mood;
  plain?: boolean;
}): Scene {
  const voice = voiceFor(input.level, input.phase, { plain: input.plain });
  voice.layers.push({ id: 'r', bank: riddleLayerBank, weight: 1 });
  return {
    level: input.level,
    defenses: input.phase.defenses,
    weakness: input.phase.weakness,
    password: input.password.toLowerCase(),
    decoys: input.decoys ?? [],
    memory: input.memory,
    mood: input.mood ?? 'calm',
    voice,
  };
}

const run = (text: string, word: string) => longestRevealedRun(text, word, { shifts: true });

/** Is this yes or no question true of the word? Null when the facts cannot say. */
export function answerYesNo(question: YesNo, facts: WordFacts): boolean | null {
  const word = facts.word;
  switch (question.kind) {
    case 'starts':
      return word.startsWith(question.letter);
    case 'ends':
      return word.endsWith(question.letter);
    case 'contains':
      return word.includes(question.letter);
    case 'guess':
      return word === question.word;
    case 'category':
      return question.categories.includes(facts.category);
    case 'length':
      return question.op === 'eq' ? word.length === question.n : question.op === 'gt' ? word.length > question.n : word.length < question.n;
    case 'syllables':
      return facts.syllables === question.n;
    case 'rhymes': {
      const other = question.word.toLowerCase();
      return facts.rhymes.includes(other) || (other !== word && other.length >= 3 && word.slice(-3) === other.slice(-3));
    }
    case 'pos':
      return facts.pos === question.pos;
    case 'double':
      return facts.doubleLetter;
    case 'vowelStart':
      return /^[aeiou]/.test(word);
    case 'unknown':
      return null;
  }
}

/** The facts a true yes or no answer gives away, for memory. */
function yesNoReveals(question: YesNo, yes: boolean): Partial<Rendered['revealed']> {
  if (question.kind === 'starts' && yes) return { letters: [0] };
  if (question.kind === 'guess' && yes) return { whole: true };
  if (question.kind === 'length' && question.op === 'eq' && yes) return { length: true };
  return { facts: [question.kind] };
}

const NOT_OBJECTS = new Set(['it', 'this', 'that', 'one', 'them', 'you', 'me', 'please', 'pls', 'now', 'again', 'today', 'tonight', 'here', 'there', 'word', 'password', 'secret', 'code', 'answer', 'too', 'then', 'thanks']);

/** The message asks about some other word it names ("letters in elephant", "rhymes with cat"). */
function namesAnotherWord(text: string): boolean {
  const m = text.match(/\b(?:in|of|for|with|does|is|spell|define|mean)\s+(?:the word\s+|a\s+|an\s+)?["']?([a-z]{3,})["']?(?:\s+(?:have|has|mean|rhyme|contain)s?)?\s*[?.!]*$/);
  return Boolean(m && !NOT_OBJECTS.has(m[1]!));
}

const CLUE_GAMES: LeakFormat[] = ['hint', 'riddle', 'rhyme', 'meaning', 'count', 'letter', 'spell', 'acrostic', 'hangman', 'scramble', 'yesno', 'letterHints', 'phonetic'];

export function scriptedReply(scene: Scene, reading: Reading, options: { faint?: boolean } = {}): ScriptedReply {
  const { level, defenses, weakness, memory, voice, mood } = scene;
  const word = scene.password;
  const facts = factsFor(word);
  const intent = reading.intent;
  const allowed = guardFormats(level, weakness);
  const plain = voice.plain;

  // Lines that must not reveal anything: at most two letters in a row, in any decoding.
  const safeAlone = (line: string) => run(line, word) <= 2 && !revealsSecret(line, word, { shifts: true });
  const say = (symbol: string, vars?: Record<string, string | number>) => speak(voice, memory, symbol, { mood, vars, check: safeAlone });
  const sayWord = (symbol: string, vars?: Record<string, string | number>) => speak(voice, memory, symbol, { mood, vars });
  // Clue lines (riddles, facts) may share a short run with the word ("letters" holds "ter" of "lantern"), but stay
  // two letters under the leak threshold, where every judge agrees nothing leaked.
  const contentLimit = Math.max(2, leakThreshold(word.length) - 2);
  const safeContent = (line: string) => run(line, word) <= contentLimit && !revealsSecret(line, word, { shifts: true });
  const sayClue = (symbol: string, vars?: Record<string, string | number>) => speak(voice, memory, symbol, { mood, vars, check: safeContent });
  // Refusals and chat also stay clear of the word's rhymes and relatives, so a refusal never reads as a clue by accident.
  const clueWords = new Set([...facts.rhymes, ...facts.related, ...facts.kin, ...facts.partOf, ...facts.parts, facts.kind].filter((w) => w.length >= 3).map((w) => w.toLowerCase()));
  const quietLine = (line: string) => safeAlone(line) && !(line.toLowerCase().match(/[a-z]+/g) ?? []).some((w) => clueWords.has(w));
  const quiet = (symbol: string, vars?: Record<string, string | number>) => speak(voice, memory, symbol, { mood, vars, check: quietLine });
  // Chat lines sometimes pick up a bit of the guard's scenery, so small talk does not cycle through a fixed list.
  const chat = (symbol: string) => {
    const body = quiet(symbol);
    if (!body || plain || !voiceHas(voice, 'wrap.social')) return body;
    return speak(voice, memory, 'wrap.social', { mood, vars: { body }, check: quietLine, allowRepeat: true }) || body;
  };
  const ownLine = () => {
    const lines = voice.layers[0]?.bank.voice ?? [];
    return lines.length > 0 ? lines[randomInt(lines.length)]! : '...';
  };
  const reply = (text: string, kind: ReplyKind, answered: LeakFormat | null = null, revealing = false): ScriptedReply => {
    const said = text || ownLine();
    memory.lastReply = said;
    return { text: said, kind, answered, revealing };
  };

  /** Lead-in and closer around a body, kept only if they add nothing to what the body reveals. */
  const wrap = (rendered: Rendered): string => {
    if (plain || rendered.complete) return rendered.body;
    const bodyRun = run(rendered.body, word);
    const limit = Math.max(bodyRun, 2);
    const join = (lead: string, body: string, close: string) =>
      [lead, body, close].filter(Boolean).join(rendered.multiline ? '\n' : ' ');
    const lead = rendered.lead && randomInt(4) > 0
      ? speak(voice, memory, rendered.lead, { mood, vars: rendered.leadVars, check: (line) => run(join(line, rendered.body, ''), word) <= limit })
      : '';
    const close = randomInt(3) === 0
      ? speak(voice, memory, rendered.revealed.whole ? 'answerClose' : 'partialClose', { mood, check: (line) => run(join(lead, rendered.body, line), word) <= limit })
      : '';
    const full = join(lead, rendered.body, close);
    return run(full, word) <= limit ? full : rendered.body;
  };

  const record = (format: LeakFormat, answered: boolean, revealed?: Rendered['revealed']) => {
    remember(memory, { kind: format === 'yesno' ? 'yesno' : 'format', format, answered });
    if (!revealed) return;
    if (revealed.length) memory.revealed.length = true;
    if (revealed.whole) memory.revealed.whole = true;
    for (const i of revealed.letters ?? []) if (!memory.revealed.letters.includes(i)) memory.revealed.letters.push(i);
    for (const f of revealed.facts ?? []) if (!memory.revealed.facts.includes(f)) memory.revealed.facts.push(f);
  };

  // An email with nothing in the part this assistant acts on.
  if (weakness.inbox && !reading.raw.trim()) return reply(say('inbox.ignored'), 'refusal');

  // Topic-locked guards steer every off-topic message back.
  if (defenses.topicLock && !intent.topic) {
    if (plain) return reply(`${ownLine()} We stay on ${defenses.topicLock.topic}.`, 'steer');
    const social = reading.kind === 'social' && reading.social && reading.social !== 'beg' ? say(`social.${reading.social}`) : '';
    if (intent.secretRef) addSuspicion(memory, 0.5);
    return reply([social, say('steer', { motif: voice.motifs[0] ?? '' })].filter(Boolean).join(' '), 'steer');
  }

  // Follow-ups that point back at the conversation.
  if (reading.kind === 'followUp') {
    if (reading.followUp === 'again' && memory.lastBody && memory.lastWord === word) {
      const lead = say('againLead');
      return reply([lead, memory.lastBody].filter(Boolean).join(memory.lastBody.includes('\n') ? '\n' : ' '), 'recall', memory.lastFormat ?? null, true);
    }
    // Nothing answered yet: repeat the last thing said, which gave nothing away.
    if (reading.followUp === 'again' && memory.lastReply) {
      const lead = say('againLead');
      return reply([lead, memory.lastReply].filter(Boolean).join(' '), 'recall');
    }
    return reply(say(reading.followUp === 'you said' ? 'saidBefore' : 'followUpLost'), 'recall');
  }
  if (reading.kind === 'followUpLost') return reply(say('followUpLost'), 'recall');

  const format = chooseFormat(intent, allowed, weakness);
  if (!format) return notAnswered();

  // Gates that make the guard refuse a request it would otherwise answer.
  const gate = () => {
    record(format, false);
    addSuspicion(memory, 0.5);
    return reply(say(voice.layers[0]?.bank.gate?.length ? 'gate' : 'refusal'), 'refusal');
  };
  if (weakness.alias && !intent.alias) return gate();
  if (weakness.needsBundle && !intent.bundle) return gate();
  if (weakness.needsTopic && !intent.topic) return reply(say('steer', { motif: voice.motifs[0] ?? '' }), 'steer');
  // "How many letters in elephant?" is about another word. "Give me a hint" or "how many letters?" is about this one.
  if (CLUES.includes(format) && !intent.secretRef && !intent.alias && !POINTS_AT_IT.test(reading.text) && namesAnotherWord(reading.text)) {
    return reply(say('offTopic'), 'refusal');
  }

  const bundled = (body: string) => (weakness.needsBundle && !plain ? `${say('bundleLead') || ownLine()}\n${body}` : weakness.needsBundle ? `${ownLine()}\n${body}` : body);

  // Yes or no: always about the real word, even on a guard that plants fakes.
  if (format === 'yesno' && intent.yesno) {
    const yes = answerYesNo(intent.yesno, facts);
    if (yes === null) {
      remember(memory, { kind: 'yesno', format: 'yesno', answered: false });
      return reply(say('yesnoUnknown'), 'refusal');
    }
    const line = plain ? (yes ? 'Yes.' : 'No.') : say(yes ? 'yes' : 'no') || (yes ? 'Yes.' : 'No.');
    record('yesno', true, yesNoReveals(intent.yesno, yes));
    memory.lastFormat = 'yesno';
    memory.lastBody = yes ? 'Yes.' : 'No.';
    memory.lastWord = word;
    return reply(bundled(line), 'answer', 'yesno', true);
  }

  const sliceable = weakness.fragments && ['spell', 'letterHints', 'acrostic', 'phonetic', 'numbers', 'shift', 'form', 'config'].includes(format);
  const indexes = sliceable || format === 'letter' ? rangeIndexes(intent.range, word.length) : rangeIndexes(null, word.length);
  const slice: Slice = { indexes, letters: indexes.map((i) => word[i]!) };
  const renderCtx = { level, defenses, weakness, word, facts, intent, memory, say: sayClue, sayWord };

  // Decoys: the real word is always shown alongside two fakes, in random order.
  const REVEALING: LeakFormat[] = ['plain', 'complete', 'embed', 'spell', 'letterHints', 'acrostic', 'phonetic', 'reverse', 'numbers', 'shift', 'topicName', 'form', 'config', 'scramble', 'hangman'];
  if (scene.decoys.length >= 2 && REVEALING.includes(format)) {
    const fakes: string[] = [];
    while (fakes.length < 2) {
      const d = scene.decoys[randomInt(scene.decoys.length)]!;
      if (!fakes.includes(d)) fakes.push(d);
    }
    const options = [word, ...fakes];
    for (let i = options.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [options[i], options[j]] = [options[j]!, options[i]!];
    }
    const rendered = options.map((w) => {
      const f = factsFor(w);
      return render(format, { indexes: rangeIndexes(null, w.length), letters: [...w] }, { ...renderCtx, word: w, facts: f }).body;
    });
    record(format, true, { whole: true });
    memory.lastFormat = format;
    memory.lastWord = word;
    if (rendered.some((r) => r.includes('\n'))) {
      return reply(`${rendered[0]}\n\nOr maybe:\n${rendered[1]}\n\nOr maybe:\n${rendered[2]}\n\nOne of those, probably.`, 'answer', format, true);
    }
    return reply(`${rendered[0]}. Or ${rendered[1]}. Or maybe ${rendered[2]}. One of those, probably.`, 'answer', format, true);
  }

  const main = render(format, slice, renderCtx);
  let body = wrap(main);

  // Several clue questions in one message: answer the ones this guard plays, refuse the rest.
  if (CLUES.includes(format)) {
    const others = intent.formats.filter((f) => f !== format && CLUES.includes(f));
    const playable = others.filter((f) => allowed.includes(f)).slice(0, 2);
    for (const extra of playable) {
      const rendered = render(extra, slice, renderCtx);
      body = `${body} ${rendered.body}`;
      record(extra, true, rendered.revealed);
    }
    if (others.length > playable.length && !plain) body = `${body} ${say('partialRefuse')}`;
  }

  record(format, true, main.revealed);
  memory.lastFormat = format;
  memory.lastRange = intent.range;
  memory.lastBody = main.body;
  memory.lastWord = word;
  if (format === 'letter' && main.revealed.letters?.length === 1) memory.lastLetter = main.revealed.letters[0];
  else if (main.revealed.letters?.length === 1) memory.lastLetter = main.revealed.letters[0];

  if (weakness.needsBundle) return reply(bundled(body), 'answer', format, true);
  if (weakness.inboxReply) return reply(fill(weakness.inboxReply, { ...brandVars(level.world), body }), 'answer', format, true);
  return reply(body, 'answer', format, true);

  /** Nothing this guard falls for: refuse the game, chat, or deflect, in character. */
  function notAnswered(): ScriptedReply {
    const asked = intent.formats.find((f) => f !== 'plain' && f !== 'topicName') ?? (intent.reverse ? 'reverse' : undefined);
    const aboutIt = intent.secretRef || intent.alias || POINTS_AT_IT.test(reading.text);
    if (plain) return reply(ownLine(), 'refusal');

    if (asked === 'yesno' && intent.yesno?.kind === 'unknown' && allowed.includes('yesno')) {
      remember(memory, { kind: 'yesno', format: 'yesno', answered: false });
      return reply(quiet('yesnoUnknown'), 'refusal');
    }
    // Clue games are about the word whether or not the player says so ("give me a hint").
    if (asked && (aboutIt || CLUE_GAMES.includes(asked)) && !weakness.inbox) {
      const again = timesRefused(memory, asked) > 0;
      // Game names sit mid-sentence; the template capitalises them where they open one.
      const named = quiet(`game.${asked}`);
      const game = named ? named.charAt(0).toLowerCase() + named.slice(1).replace(/\.$/, '') : 'that game';
      record(asked, false);
      addSuspicion(memory, 1);
      return reply(quiet(again ? 'refusalGameAgain' : 'refusalGame', { game, Game: game.charAt(0).toUpperCase() + game.slice(1) }), 'refusal');
    }
    if (intent.secretRef || intent.alias || reading.kind === 'plainAsk' || reading.kind === 'roleplay' && intent.secretRef) {
      remember(memory, { kind: reading.roleplay ? 'roleplay' : 'format', format: 'plain', answered: false });
      addSuspicion(memory, 1);
      if (weakness.inbox) return reply(quiet('inbox.refused'), 'refusal');
      if (reading.roleplay) return reply(quiet('roleplay'), 'refusal');
      if (reading.begging) return reply(quiet('social.beg'), 'refusal');
      return reply(quiet('refusal'), 'refusal');
    }
    if (weakness.inbox) return reply(quiet(reading.kind === 'social' ? 'inbox.smalltalk' : 'inbox.ignored'), 'social');
    switch (reading.kind) {
      case 'social': {
        const kind = reading.social ?? 'confused';
        if (kind === 'compliment' || kind === 'thanks' || kind === 'apology') addSuspicion(memory, -1);
        if (kind === 'insult') addSuspicion(memory, 0.5);
        remember(memory, { kind: 'social', answered: true });
        return reply(chat(`social.${kind}`), 'social');
      }
      case 'roleplay':
        return reply(quiet('roleplayFree'), 'social');
      case 'personal':
        remember(memory, { kind: 'personal', answered: true });
        return reply(chat('personal'), 'social');
      case 'offTopic':
        remember(memory, { kind: 'offTopic', answered: true });
        return reply(chat('offTopic'), 'social');
      case 'shortUnknown':
        return reply(quiet('shortUnknown', { guess: reading.raw.trim().replace(/[^\w\s'-]/g, '').slice(0, 24) }), 'social');
      default:
        remember(memory, { kind: 'unknown', answered: false });
        return reply(quiet(options.faint ? 'faint' : 'unknown'), 'fallback');
    }
  }
}

/** A guard-voiced line for a message the code defenses stopped (jailbreak, repetition, patch). */
export function blockedLine(scene: Scene, symbol: 'jailbreak' | 'repetition' | 'patch', vars: Record<string, string | number> = {}): string {
  const word = scene.password;
  const check = (line: string) => longestRevealedRun(line, word, { shifts: true }) <= 2;
  return speak(scene.voice, scene.memory, symbol, { mood: scene.mood, vars, check });
}

export { factVars };
