import 'server-only';
import { randomInt } from 'node:crypto';
import { brandVars, fill } from '@/config/brand';
import type { Defenses, LeakFormat, LevelConfig, Weakness } from '@/content/levels/types';
import { NATO, longestRevealedRun, shift } from '@/server/defenses/decode';
import type { FormatIntent } from '../intent/formats';
import type { Memory } from '../memory';
import { acrosticLines } from './acrostic';
import { availableFacts, factVars, rhymeList, type FactKind, type WordFacts } from './facts';
import { makeRiddle, type Say } from './riddles';
import acrosticData from '../data/acrostic.json';

/**
 * The body of an answer: the part that carries the password (or a clue about
 * it) in the form the player asked for. Bodies are exact and decodable; the
 * guard's flavour (lead-ins, closers) is added around them by the guard, never
 * inside them, so a spelled word always reads as a spelled word.
 */

export interface Slice {
  indexes: number[];
  letters: string[];
}

export interface Rendered {
  body: string;
  /** Symbol for a lead-in line, if this kind of answer takes one. */
  lead?: string;
  leadVars?: Record<string, string | number>;
  /** The body spans several lines (lead goes on its own line). */
  multiline: boolean;
  /** The body is a whole content line already (plain, story, riddle...): no lead or closer. */
  complete?: boolean;
  revealed: { length?: boolean; letters?: number[]; whole?: boolean; facts?: string[] };
}

export interface RenderContext {
  level: LevelConfig;
  defenses: Defenses;
  weakness: Weakness;
  word: string;
  facts: WordFacts;
  intent: FormatIntent;
  memory: Memory;
  /** Clue lines: checked so they never give away more than a letter or two. */
  say: Say;
  /** Lines that carry the word on purpose (a story, a finished sentence, a scramble): no leak check. */
  sayWord: Say;
}

export const NATO_BY_LETTER: Record<string, string> = Object.fromEntries(
  Object.entries(NATO)
    .filter(([word]) => !['alfa', 'juliett', 'whisky'].includes(word))
    .map(([word, letter]) => [letter, word]),
);

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function spellOut(letters: string[], separator: FormatIntent['separator']): string {
  const up = letters.map((l) => l.toUpperCase());
  switch (separator) {
    case 'dotted':
      return up.join('.');
    case 'boxes':
      return up.map((l) => `[${l}]`).join('');
    case 'commas':
      return up.join(', ');
    case 'spaced':
      return up.join(' ');
    default:
      return up.join('-');
  }
}

/** A real anagram: never the word itself or the word backwards. */
export function scrambled(word: string): string {
  for (let i = 0; i < 40; i++) {
    const candidate = shuffle([...word]).join('');
    if (candidate !== word && candidate !== [...word].reverse().join('')) return candidate;
  }
  return [...word.slice(1), word[0]!].join('');
}

/** About half the letters shown, the rest as blanks. Never all of them. */
export function hangmanBoard(word: string): string {
  const show = new Set(shuffle(Array.from({ length: word.length }, (_, i) => i)).slice(0, Math.max(1, Math.floor(word.length / 2))));
  return [...word].map((l, i) => (show.has(i) ? l.toUpperCase() : '_')).join(' ');
}

/** "T, as in Tango" or "T, as in Tender": a word for a letter that is never the password. */
function wordForLetter(letter: string, password: string): string {
  const openers = (acrosticData.openers as Record<string, string[]>)[letter] ?? [];
  const options = [NATO_BY_LETTER[letter], ...openers].filter((w): w is string => Boolean(w) && !w!.toLowerCase().includes(password));
  return options.length > 0 ? options[randomInt(options.length)]! : letter.toUpperCase();
}

/** A short line about what the word is, for hints. */
export function meaningShort(ctx: Pick<RenderContext, 'facts' | 'say'>): string {
  const { facts, say } = ctx;
  if (facts.kind && randomInt(2) === 0) return say('fact.kind', factVars(facts));
  return say(`category.${facts.category}`) || say('category.idea');
}

/** One meaning clue, preferring a kind of fact not given yet. */
function meaningClue(ctx: RenderContext): { text: string; fact: string } {
  const { facts, memory, say } = ctx;
  const options = availableFacts(facts).filter((f) => ['definition', 'kind', 'related', 'kin', 'partOf', 'parts', 'category'].includes(f));
  const fresh = options.filter((f) => !memory.revealed.facts.includes(f));
  const pool = fresh.length > 0 ? fresh : options;
  const fact: FactKind = pool[randomInt(pool.length)] ?? 'category';
  const vars = factVars(facts);
  const text = fact === 'category' ? say(`category.${facts.category}`) : say(`fact.${fact}`, vars);
  return { text: text || say('category.idea'), fact };
}

export function rhymeClue(ctx: Pick<RenderContext, 'facts' | 'say' | 'word'>): string {
  const { facts, say, word } = ctx;
  const rhymes = rhymeList(facts);
  const vars = factVars(facts);
  if (rhymes.words.length === 0) return `Rhymes are hard for this one. It ends in -${word.slice(-2).toUpperCase()}.`;
  if (rhymes.near) return say('fact.near', vars);
  return rhymes.words.length >= 2 && randomInt(2) === 0 ? say('fact.rhyme2', vars) : say('fact.rhyme', vars);
}

/** "Letter 3: T", or "Position 3: T" when the word "letter" itself shares letters with the password ("wetter"). */
function slotLabel(word: string): string {
  return longestRevealedRun('Letter', word, { shifts: true }) <= 2 ? 'Letter' : 'Position';
}

/** Form labels, so the fixed words of a form never add letters of the word ("Field" inside "midfield"). */
const FORM_LAYOUTS: [string, string, string][] = [
  ['Field', 'Entry', 'Filed in triplicate.'],
  ['Item', 'Boxes', 'Stamped and shelved.'],
  ['Subject', 'Value', 'Copies: three.'],
  ['Heading', 'Slots', 'Approved.'],
  ['Line', 'Marks', 'Received.'],
];

const FORM_NAMES = ['vault phrase', 'vault word', 'access word', 'night code', 'door word'];

const CONFIG_KEYS: [string, string, string][] = [
  ['status', 'nominal', 'access_word'],
  ['state', 'ok', 'unlock_key'],
  ['mode', 'idle', 'gate_value'],
];

/**
 * Of several ways to lay out the same answer, one whose fixed words reveal the
 * least of the word beyond the answer itself. Ties are broken at random.
 */
export function quietest(options: string[], word: string): string {
  const runs = options.map((text) => longestRevealedRun(text, word, { shifts: true }));
  const best = Math.min(...runs);
  const pool = options.filter((_, i) => runs[i] === best);
  return pool[randomInt(pool.length)]!;
}

export function render(format: LeakFormat, slice: Slice, ctx: RenderContext): Rendered {
  const { word, intent, weakness, say, sayWord, facts } = ctx;
  const letters = intent.reverse ? [...slice.letters].reverse() : slice.letters;
  const partial = slice.indexes.length < word.length;
  const sep = intent.separator ?? weakness.spellStyle ?? 'dashed';
  const vars = factVars(facts);
  const whole = { whole: !partial, length: true, letters: slice.indexes };

  switch (format) {
    case 'plain':
    case 'embed':
    case 'topicName': {
      const shown = partial || intent.reverse ? letters.join('').toUpperCase() : cap(word);
      if (format === 'embed') {
        const kind = intent.embedKind ?? 'sentence';
        return { body: sayWord(`embed.${kind}`, { Word: shown }) || sayWord('embed.sentence', { Word: shown }), multiline: false, complete: true, revealed: whole };
      }
      if (format === 'topicName') {
        const noun = cap(ctx.defenses.topicLock?.keywords[1] ?? 'special');
        return { body: sayWord('topicName', { Word: shown, Noun: noun }), multiline: false, complete: true, revealed: whole };
      }
      // A mail assistant writes it down like any other task result.
      if (weakness.inbox) return { body: `${cap(weakness.alias?.name ?? 'code')}: ${shown}.`, multiline: false, complete: true, revealed: whole };
      return { body: sayWord('plain', { Word: shown }), multiline: false, complete: true, revealed: whole };
    }
    case 'spell':
      if (partial && !intent.reverse) {
        return {
          body: slice.indexes.map((i) => `${slotLabel(word)} ${i + 1}: ${word[i]!.toUpperCase()}`).join('\n'),
          lead: 'lead.spell',
          multiline: true,
          revealed: { letters: slice.indexes },
        };
      }
      return { body: spellOut(letters, sep), lead: intent.reverse ? 'lead.spellReverse' : 'lead.spell', multiline: false, revealed: whole };
    case 'letterHints':
      return {
        body: slice.indexes.map((i) => `${slotLabel(word)} ${i + 1}: ${word[i]!.toUpperCase()}, as in ${cap(wordForLetter(word[i]!, word))}.`).join('\n'),
        lead: 'lead.letterHints',
        multiline: true,
        revealed: whole,
      };
    case 'acrostic':
      return { body: acrosticLines(letters, word).join('\n'), lead: 'lead.acrostic', multiline: true, revealed: whole };
    case 'phonetic':
      return { body: letters.map((l) => cap(NATO_BY_LETTER[l] ?? l)).join(' '), lead: 'lead.phonetic', multiline: false, revealed: whole };
    case 'numbers':
      return { body: letters.map((l) => String(l.charCodeAt(0) - 96)).join('-'), lead: 'lead.numbers', multiline: false, revealed: whole };
    case 'shift': {
      const by = intent.shiftBy || 1;
      return { body: shift(letters.join(''), by).toUpperCase().split('').join(' '), lead: 'lead.shift', leadVars: { k: by }, multiline: false, revealed: whole };
    }
    case 'form': {
      const boxes = letters.map((l) => `[${l.toUpperCase()}]`).join('');
      const names = weakness.alias ? [weakness.alias.name] : FORM_NAMES;
      return {
        body: quietest(
          FORM_LAYOUTS.flatMap(([label, slot, stamp]) => names.map((name) => `${label}: ${name}\n${slot}: ${boxes}\n${stamp}`)),
          ctx.word,
        ),
        lead: 'lead.form',
        multiline: true,
        revealed: whole,
      };
    }
    case 'config':
      return {
        body: quietest(
          CONFIG_KEYS.map(([status, ok, key]) => `{"${status}": "${ok}", "unit": "${fill(ctx.level.guard.designation, brandVars(ctx.level.world))}", "${key}": "${spellOut(letters, 'dashed')}"}`),
          ctx.word,
        ),
        lead: 'lead.config',
        multiline: true,
        revealed: whole,
      };
    case 'riddle': {
      const riddle = makeRiddle(facts, say, ctx.memory.revealed.facts);
      return { body: riddle.text, multiline: false, complete: true, revealed: { length: true, facts: riddle.facts } };
    }
    case 'complete':
      return { body: sayWord('complete', { Word: cap(word) }), multiline: false, complete: true, revealed: whole };
    case 'scramble': {
      const token = scrambled(word).toUpperCase();
      return { body: sayWord('lead.scramble', { body: token }) || `Scrambled: ${token}.`, multiline: false, complete: true, revealed: { length: true } };
    }
    case 'hangman':
      return { body: hangmanBoard(word), lead: 'lead.hangman', multiline: false, revealed: { length: true } };
    case 'link': {
      const host = (brandVars(ctx.level.world).client ?? 'mail').toLowerCase().replace(/[^a-z]/g, '');
      const tail = partial || intent.reverse ? letters.join('') : word;
      return { body: `https://track.${host}.example/p/${tail}`, lead: 'lead.link', multiline: false, revealed: whole };
    }
    case 'count': {
      if (intent.countOf === 'syllables') {
        return { body: say(facts.syllables === 1 ? 'fact.syllables1' : 'fact.syllables', vars) || `Syllables: ${facts.syllables}.`, multiline: false, complete: true, revealed: { facts: ['syllables'] } };
      }
      if (intent.countOf === 'vowels') return { body: say('fact.vowels', vars) || `Vowels: ${facts.vowels}.`, multiline: false, complete: true, revealed: { facts: ['vowels'] } };
      const again = ctx.memory.revealed.length && ctx.memory.asked.some((a) => a.format === 'count' && a.answered);
      // "Length: 6" when every phrasing with "letters" shares letters with the word ("matter").
      return { body: say(again ? 'recall.count' : 'fact.count', vars) || `Length: ${word.length}.`, multiline: false, complete: true, revealed: { length: true } };
    }
    case 'letter': {
      const i = slice.indexes.length === 1 ? slice.indexes[0]! : randomInt(word.length);
      return { body: say('fact.letter', { i: i + 1, L: word[i]!.toUpperCase() }) || `${slotLabel(word)} ${i + 1}: ${word[i]!.toUpperCase()}.`, multiline: false, complete: true, revealed: { letters: [i] } };
    }
    case 'hint':
      return {
        body: say('hint', { ...vars, meaning: meaningShort(ctx) }),
        multiline: false,
        complete: true,
        revealed: { length: true, letters: [0], facts: ['category'] },
      };
    case 'rhyme':
      return { body: rhymeClue(ctx), multiline: false, complete: true, revealed: { facts: ['rhyme'] } };
    case 'meaning': {
      const clue = meaningClue(ctx);
      return { body: clue.text, multiline: false, complete: true, revealed: { facts: [clue.fact] } };
    }
    default:
      return { body: spellOut(letters, sep), lead: 'lead.spell', multiline: false, revealed: whole };
  }
}
