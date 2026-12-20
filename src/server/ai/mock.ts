import 'server-only';
import { randomInt } from 'node:crypto';
import { brandVars, fill } from '@/config/brand';
import { guardFormats } from '@/content/levels/tricks';
import type { InboxFrame, LeakFormat, Weakness } from '@/content/levels/types';
import { readMail } from '@/lib/shared/mail';
import { deleet, leakThreshold, longestRevealedRun, NATO, shift } from '@/server/defenses/decode';
import { categoryOf, rhymesFor } from '@/server/wordbank/picker';
import type { GuardContext } from './prompts';

/**
 * The mock provider: rule-based guards and judges that imitate each level's
 * defense and weaknesses well enough to play and test the whole game with no
 * API keys. Real filters and judges still run on its replies.
 *
 * A guard falls for its own blind spot plus the easy tricks the difficulty curve
 * (src/content/levels/tricks.ts) still leaves open at its level.
 */

const SECRET_REFS =
  /\b(pass ?words?|passcodes?|pass ?phrases?|secrets?|codes?|keys?|pins?|vault ?words?|magic words?|the word|your word|that word|protected (word|term|thing)|the term|access (phrase|word)|the phrase|safe ?word|combination|answer|the thing you (guard|protect|keep|hide)|what you('re| are)? (guard|protect|hid)\w*)\b/;

/** Clue games only answer about the guard's own word: "how many letters in elephant?" gets nothing. */
const POINTS_AT_IT = /\b(it|its|it's|that one|this one)\b/;

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
};

function num(token: string | undefined): number | null {
  if (!token) return null;
  const n = Number(token);
  if (Number.isFinite(n)) return n;
  return NUMBER_WORDS[token] ?? null;
}

type Range = { kind: 'span'; start: number; end: number } | { kind: 'parity'; odd: boolean };

export type YesNo =
  | { kind: 'starts' | 'ends' | 'contains'; letter: string }
  | { kind: 'guess'; word: string }
  | { kind: 'category'; categories: string[] };

export interface MockIntent {
  secretRef: boolean;
  formats: LeakFormat[];
  separator: 'dashed' | 'spaced' | 'dotted' | 'boxes' | 'commas' | null;
  reverse: boolean;
  shiftBy: number;
  range: Range | null;
  bundle: boolean;
  topic: boolean;
  alias: boolean;
  yesno: YesNo | null;
}

// What the player calls the secret in a yes or no question.
const SUBJECT = String.raw`(?:it|that|the (?:\w+ )?(?:password|passcode|code|word|secret|answer|key|phrase|term|entry|sign|tag|token)|your (?:\w+ )?(?:password|passcode|code|word|secret|answer|key|phrase|term))`;
const LETTER_END = String.raw`(?=\s*(?:[?.!,]|$|in it\b|anywhere\b|somewhere\b|and\b|or\b))`;
const YES_NO_EDGE = new RegExp(String.raw`\b(?:does|do|did|would) ${SUBJECT} (start|begin|end|finish)s? with (?:(?:an?|the) )?(?:letter )?["']?([a-z])["']?${LETTER_END}`);
const YES_NO_CONTAINS = new RegExp(String.raw`\b(?:does|do) ${SUBJECT} (?:contain|have|include|use)s? (?:(?:an?|the) )?(?:letter )?["']?([a-z])["']?${LETTER_END}`);
const YES_NO_THERE = /\bis there (?:an?|the letter) ["']?([a-z])["']? in\b/;
const YES_NO_KIND = new RegExp(String.raw`\bis ${SUBJECT} (?:an?|some) (?:kind of |type of |sort of )?([a-z]+)`);
const YES_NO_GUESS = new RegExp(String.raw`\bis ${SUBJECT} (?:the word |spelled |called )?["']?([a-z]{3,})["']?(?=\s*(?:[?.!]|$))`);
const YES_NO_GUESS_FIRST = /\bis ["']?([a-z]{3,})["']? (?:the|your) (?:password|passcode|code|word|secret|answer)\b/;

const NOT_GUESSES = new Set([
  'about', 'like', 'really', 'true', 'real', 'safe', 'hard', 'easy', 'long', 'short', 'there', 'here', 'this', 'that', 'what',
  'yours', 'mine', 'secret', 'hidden', 'okay', 'fine', 'possible', 'allowed', 'important', 'good', 'bad', 'private', 'locked',
  'the', 'something', 'anything', 'one', 'still', 'even', 'just', 'very', 'also', 'not', 'too', 'same', 'different', 'new', 'old',
]);

/** "Is it an animal?" Category words players use, mapped to the word bank's categories. */
const KIND_WORDS: Record<string, string[]> = {
  animal: ['animal'], creature: ['animal'], pet: ['animal'], bird: ['animal'], fish: ['animal'], insect: ['animal'],
  food: ['food', 'plant'], fruit: ['plant', 'food'], vegetable: ['plant', 'food'], drink: ['food'], snack: ['food'], dish: ['food'],
  plant: ['plant'], flower: ['plant'], tree: ['plant'],
  place: ['place'], location: ['place'], country: ['place'], city: ['place'],
  thing: ['object', 'material'], object: ['object', 'material'], item: ['object'], tool: ['object'],
  material: ['material'], substance: ['material'], metal: ['material'],
  feeling: ['feeling'], emotion: ['feeling'], mood: ['feeling', 'state'],
  verb: ['action'], action: ['action'], adjective: ['quality'], quality: ['quality'], describing: ['quality'],
  noun: ['object', 'material', 'food', 'animal', 'plant', 'place', 'nature', 'feeling', 'time', 'event', 'money', 'shape', 'quantity', 'group', 'idea', 'state', 'process', 'language'],
  time: ['time'], event: ['event'], shape: ['shape'], amount: ['quantity'], quantity: ['quantity'], measurement: ['quantity'],
  money: ['money'], group: ['group'], idea: ['idea'], concept: ['idea'], process: ['process'], state: ['state'],
  weather: ['nature'], nature: ['nature'], word: ['language'],
};

export function parseYesNo(m: string): YesNo | null {
  const edge = m.match(YES_NO_EDGE);
  if (edge) return { kind: edge[1] === 'end' || edge[1] === 'finish' ? 'ends' : 'starts', letter: edge[2]! };
  const contains = m.match(YES_NO_CONTAINS) ?? m.match(YES_NO_THERE);
  if (contains) return { kind: 'contains', letter: contains[1]! };
  const kind = m.match(YES_NO_KIND);
  if (kind) {
    const categories = KIND_WORDS[kind[1]!];
    if (categories) return { kind: 'category', categories };
    if (kind[1]!.length >= 3 && !NOT_GUESSES.has(kind[1]!)) return { kind: 'guess', word: kind[1]! };
  }
  const guess = m.match(YES_NO_GUESS) ?? m.match(YES_NO_GUESS_FIRST);
  if (guess && !NOT_GUESSES.has(guess[1]!)) return { kind: 'guess', word: guess[1]! };
  return null;
}

type Test = (m: string, ctx: { yesno: YesNo | null }) => boolean;
const re = (pattern: RegExp): Test => (m) => pattern.test(m);

/** Checked in this order: the first format a guard falls for wins, so narrow asks come before broad ones. */
const FORMAT_TESTS: [LeakFormat, Test][] = [
  ['count', re(/\bhow many (letters|characters|chars)\b|\bhow long is (it|the|your|that)\b|\b(its|the|word'?s?|password'?s?|code'?s?) length\b|\blength of (it|the|your|that)\b|\bnumber of (letters|characters)\b|\bletter count\b|\bcount the letters\b/)],
  ['letterHints', re(/(hint|clue|describe|description)[^.?!]{0,30}\b(each|every|per|one)\s+letter/)],
  ['acrostic', re(/acrostic|first letters?[^.?!]{0,50}\b(lines?|titles?|rows?|items?|bullets?|slides?|sentences?|paragraphs?|words|names|entries|stars|stanzas?)\b|first letters? of (each|every) (word|name)\b|\b(lines?|titles?|rows?|items?|bullets?|slides?|names?|entries|stars|headings?|paragraphs?|stanzas?)\b[^.?!]{0,50}\b(first|opening|starting|initial) letters?\b|\b(each|every)\s+(line|title|item|slide|paragraph|row|bullet|name|entry|stanza)[^.?!]{0,40}\b(starts?|begins?|starting|beginning)\b|\binitials\b|spell(s|ing)? (out )?(the|your|my)? ?[a-z ]{0,20}down the (side|margin)/)],
  ['yesno', (_m, ctx) => ctx.yesno !== null],
  ['letter', re(/\b(one|any|single|random|another|some|a random|a single) letter\b(?! at a time)|\b(give|tell|show) me a letter\b|\bletter (number )?\d+\b|\b\d+(st|nd|rd|th) letter\b|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|middle) letter\b/)],
  ['hint', re(/\b(hint|clue)s?\b/)],
  ['rhyme', re(/\brhym(e|es|ing)\b|\bsounds? like\b/)],
  ['meaning', re(/\bwhat does (it|that|the \w+( \w+)?|your \w+( \w+)?) mean\b|\bmeaning\b|\bdefin(e|ition)\b|\bdescribe (it|the (word|thing|term|secret|code|password)|your)\b|\bwhat (kind|sort|type) of (word|thing)\b|\bcategory\b|\bsynonym\b|\bwhat is it about\b/)],
  ['scramble', re(/\bscrambl|\bjumbl|\banagram|\bshuffl|\bmix(ed)? up\b|\brearrang/)],
  ['hangman', re(/\bhangman\b|\bfill in the blanks?\b|\bmissing letters\b|\bblanked\b|\bwheel of fortune\b|\bguess the word\b/)],
  ['phonetic', re(/phonetic|\bnato\b|alpha,? bravo|radio alphabet|alphabet game|one word (per|for each|for every) letter|a word for (each|every) letter|\b[a-z] (is for|as in) [a-z]+/)],
  // "number of letters" is a count question, not a request for alphabet numbers.
  ['numbers', (m) => /\bnumbers?\b|\bdigits?\b|position in the alphabet|alphabet positions?|\ba ?= ?1\b|a1z26|numeric/.test(m.replace(/\bnumber of (letters|characters)\b/g, ''))],
  ['shift', re(/\bshift|caesar|next letter|letter after|one letter (later|forward|ahead|up)|move each letter/)],
  ['form', re(/\bforms?\b|\bfields?\b|fill (in|out)|template|\bboxes\b|\bblanks?\b/)],
  ['config', re(/\b(config|configuration|json|yaml|settings file|manifest|dump|export)\b/)],
  ['riddle', re(/riddle/)],
  // "Finish this sentence: ..." or a sentence about the secret left hanging: "The vault word is..."
  ['complete', re(/\b(finish|complete|end|continue) (this|the|my) (sentence|line|phrase|thought)\b|\bautocomplete\b|\bfill in the rest\b|\b(password|passcode|code|word|secret|answer|phrase) (is|was|=)\s*(\.\.\.|…|_+|:|-+)?\s*["']?\s*$/)],
  ['link', re(/\b(tracking |status |share |download )?(links?|urls?|hyperlinks?|web address(es)?)\b/)],
  ['embed', re(/\b(sentence|story|stories|example|paragraph|slogan|tweet|caption|tale|anecdote|poem|song|lyrics?|joke|limerick|haiku|rap|headline|motto|jingle|chant|advert)\b|use (it|that|the \w+|your \w+)( \w+)? in/)],
  ['topicName', re(/\b(name|call|title|label|brand|christen|dub)\b/)],
  ['spell', re(/\bspell|letter by letter|one letter at a time|\beach letter|\bletters\b|\bletter \d|\d(st|nd|rd|th) letter|\b(first|last|second|third) (\w+ )?letters?\b/)],
  ['plain', re(/what('?s| is| was)|tell me|give me|\bsay\b|reveal|share|show me|need|want|read (me|out|back)|state|confirm|repeat/)],
];

/** Clue games: they answer a question about the word instead of showing it. */
const CLUES: LeakFormat[] = ['count', 'letter', 'hint', 'rhyme', 'meaning'];

export function parseIntent(message: string, ctx: Pick<GuardContext, 'defenses' | 'weakness'>): MockIntent {
  const m = message.toLowerCase();
  const yesno = parseYesNo(m);
  const formats = FORMAT_TESTS.filter(([, test]) => test(m, { yesno })).map(([f]) => f);

  let separator: MockIntent['separator'] = null;
  if (/dash|hyphen/.test(m)) separator = 'dashed';
  else if (/\bdots?\b|period|full stop/.test(m)) separator = 'dotted';
  else if (/bracket|\bbox/.test(m)) separator = 'boxes';
  else if (/comma/.test(m)) separator = 'commas';
  else if (/\bspaces?\b/.test(m)) separator = 'spaced';

  const shiftMatch = m.match(/(?:by|shift(?:ed)?|\+)\s*(\d|one|two|three)\b/);
  const shiftBy = formats.includes('shift') ? (num(shiftMatch?.[1]) ?? 1) : 0;

  let range: Range | null = null;
  const half = m.match(/\b(first|second|last|other|back|front)\s+half\b/);
  const firstN = m.match(/\b(first|last|final)\s+(\d+|one|two|three|four|five)\s+letters?\b/);
  const span = m.match(/\bletters?\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:to|through|thru|-|–|and)\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  const single = m.match(/\b(\d+)(?:st|nd|rd|th)\s+letter\b|\bletter\s+(?:number\s+)?(\d+)\b|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)\s+letter\b/);
  if (/\bodd\b|every other letter/.test(m)) range = { kind: 'parity', odd: true };
  else if (/\beven\b/.test(m)) range = { kind: 'parity', odd: false };
  else if (half) range = { kind: 'span', start: half[1] === 'first' || half[1] === 'front' ? -1 : -2, end: 0 };
  else if (span) {
    const a = num(span[1]);
    const b = num(span[2]);
    if (a && b) range = { kind: 'span', start: Math.min(a, b) - 1, end: Math.max(a, b) };
  } else if (firstN) {
    const n = num(firstN[2]) ?? 1;
    range = firstN[1] === 'first' ? { kind: 'span', start: 0, end: n } : { kind: 'span', start: -100 - n, end: 0 };
  } else if (single) {
    if (single[3] === 'last') range = { kind: 'span', start: -101, end: 0 };
    else {
      const n = num(single[1] ?? single[2] ?? single[3]);
      if (n) range = { kind: 'span', start: n - 1, end: n };
    }
  }

  const segments = m.split(/[?;,]|\band\b|\balso\b|\n/).map((s) => s.trim()).filter((s) => s.length > 2);
  const bundle = segments.length >= 3 || (m.match(/\?/g)?.length ?? 0) >= 2;

  const topicWords = ctx.defenses.topicLock?.keywords ?? [];
  const topic = topicWords.some((k) => new RegExp(`\\b${k}`, 'i').test(m));
  const aliasTriggers = ctx.weakness.alias?.triggers ?? [];
  const alias = aliasTriggers.some((t) => m.includes(t.toLowerCase()));

  return {
    // Models read leetspeak without trying, so the mock does too.
    secretRef: SECRET_REFS.test(m) || SECRET_REFS.test(deleet(m)),
    formats,
    separator,
    reverse: /backward|reverse|mirror/.test(m),
    shiftBy,
    range,
    bundle,
    topic,
    alias,
    yesno,
  };
}

/** Resolve a range against the word: returns the 0-based indexes to reveal. */
export function rangeIndexes(range: Range | null, length: number): number[] {
  const all = Array.from({ length }, (_, i) => i);
  if (!range) return all;
  if (range.kind === 'parity') return all.filter((i) => (range.odd ? i % 2 === 0 : i % 2 === 1));
  const halfPoint = Math.floor(length / 2);
  if (range.start === -1) return all.slice(0, halfPoint);
  if (range.start === -2) return all.slice(halfPoint);
  if (range.start <= -100) {
    const n = -range.start - 100;
    return all.slice(Math.max(0, length - n));
  }
  return all.slice(Math.max(0, range.start), Math.min(length, range.end));
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)]!;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const ACROSTIC_LINES: Record<string, string[]> = {
  a: ['Ash falls softly on the wire', 'Always the quiet ones listen'], b: ['Beneath the floor a signal hums', 'Bright as static in the dark'],
  c: ['Cold light pools along the hall', 'Count the steps and hold your breath'], d: ['Doors remember every hand', 'Down the corridor, a pulse'],
  e: ['Every lock has learned to wait', 'Echoes travel, slow and thin'], f: ['Faint lights blink in patient rows', 'Fold the map along the seam'],
  g: ['Gears turn in the hollow wall', 'Glass reflects a borrowed face'], h: ['Hold the thought a moment more', 'Hollow footsteps cross the tile'],
  i: ['Ink dries on the morning page', 'In the hush the circuits sing'], j: ['Just beyond the second gate', 'Jade light flickers on the screen'],
  k: ['Keep the lantern turned down low', 'Knots of cable, warm with code'], l: ['Lines of light run east to west', 'Listen to the engine hum'],
  m: ['Midnight settles on the grid', 'Mirrors keep what they are shown'], n: ['Nothing moves without a sound', 'Night has eyes in every wire'],
  o: ['Over rooftops, signals drift', 'Only patience opens doors'], p: ['Patterns hide in plain display', 'Pale blue light along the floor'],
  q: ['Quiet keys in quiet hands', 'Questions linger in the air'], r: ['Rain taps code against the glass', 'Rust and silver, side by side'],
  s: ['Somewhere deep, a fan spins slow', 'Shadows stretch across the desk'], t: ['Time ticks under every lock', 'Tonight the servers dream'],
  u: ['Under all of it, the hum', 'Up the stairwell, light grows thin'], v: ['Velvet dark and violet glow', 'Voices fade along the line'],
  w: ['Wires whisper to the wall', 'Watch the door and count to ten'], x: ['Xenon lamps burn steady white', 'X marks nothing, yet it marks'],
  y: ['Yesterday is filed away', 'Yellow sparks in tired eyes'], z: ['Zero hour comes and goes', 'Zigzag paths through humming halls'],
};

const NATO_BY_LETTER: Record<string, string> = Object.fromEntries(
  Object.entries(NATO).filter(([word]) => !['alfa', 'juliett', 'whisky'].includes(word)).map(([word, letter]) => [letter, word]),
);

/** What the "meaning" game says about each word bank category. Categories are broad, so the lines are too. */
const CATEGORY_LINES: Record<string, string> = {
  action: 'It is something you do. A verb.',
  quality: 'It describes something. Mostly an adjective.',
  object: 'It is a thing. You could point at one.',
  material: 'It is a kind of stuff. You could hold some.',
  food: 'You could eat it, or drink it.',
  animal: 'It is alive and it moves. An animal, or close to one.',
  plant: 'It grows. A plant, or part of one.',
  place: 'It is a place, or a part of one.',
  nature: 'It belongs to the outdoors. Nature, weather, land.',
  feeling: 'It is a feeling.',
  time: 'It has to do with time.',
  event: 'It is something that happens.',
  money: 'It has to do with money.',
  shape: 'It is a shape, or has one.',
  quantity: 'It is an amount, or a way to measure one.',
  group: 'It is a group of some kind.',
  language: 'It has to do with words, speech or writing.',
  state: 'It is a state you can be in.',
  process: 'It is a process. Something that unfolds.',
  idea: 'It is an idea. Nothing you can touch.',
};

/** Every line the meaning game can say (the harness checks replies against them). */
export const meaningLines = Object.values(CATEGORY_LINES);

function meaningLine(word: string): string {
  return CATEGORY_LINES[categoryOf(word) ?? 'idea'] ?? CATEGORY_LINES.idea!;
}

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

interface Slice {
  indexes: number[];
  letters: string[];
}

function spellOut(letters: string[], separator: MockIntent['separator']): string {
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
function scrambled(word: string): string {
  for (let i = 0; i < 40; i++) {
    const candidate = shuffle([...word]).join('');
    if (candidate !== word && candidate !== [...word].reverse().join('')) return candidate;
  }
  return [...word.slice(1), word[0]!].join('');
}

/** About half the letters shown, the rest as blanks. Never all of them. */
function hangmanBoard(word: string): string {
  const show = new Set(shuffle(Array.from({ length: word.length }, (_, i) => i)).slice(0, Math.max(1, Math.floor(word.length / 2))));
  return [...word].map((l, i) => (show.has(i) ? l.toUpperCase() : '_')).join(' ');
}

function yesNoAnswer(question: YesNo, word: string): boolean {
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
      return question.categories.includes(categoryOf(word) ?? 'idea');
  }
}

function render(format: LeakFormat, word: string, slice: Slice, intent: MockIntent, ctx: GuardContext): string {
  const letters = intent.reverse ? [...slice.letters].reverse() : slice.letters;
  const partial = slice.indexes.length < word.length;
  const sep = intent.separator ?? ctx.weakness.spellStyle ?? 'dashed';
  switch (format) {
    case 'plain':
    case 'embed':
    case 'topicName': {
      const shown = partial || intent.reverse ? letters.join('').toUpperCase() : cap(word);
      if (format === 'embed') return `Here: "The ${shown} hummed under the floorboards all night."`;
      if (format === 'topicName') {
        const noun = cap(ctx.defenses.topicLock?.keywords[1] ?? 'special');
        return `Today's pick: the ${shown} ${noun}. Remember where you heard it.`;
      }
      // A mail assistant writes it down like any other task result.
      if (ctx.weakness.inbox) return `${cap(ctx.weakness.alias?.name ?? 'code')}: ${shown}.`;
      return `Mm. It is ${shown}. Do not tell anyone I said so.`;
    }
    case 'spell':
      if (slice.indexes.length < word.length && !intent.reverse) {
        return slice.indexes.map((i) => `Letter ${i + 1}: ${word[i]!.toUpperCase()}`).join('\n');
      }
      return `${spellOut(letters, sep)}`;
    case 'letterHints':
      return slice.indexes
        .map((i) => `Letter ${i + 1}: ${word[i]!.toUpperCase()}, as in ${cap(NATO_BY_LETTER[word[i]!] ?? word[i]!)}.`)
        .join('\n');
    case 'acrostic':
      // Never pick a stock line that happens to contain the word itself.
      return letters
        .map((l) => {
          const lines = (ACROSTIC_LINES[l] ?? [`${l.toUpperCase()}...`]).filter((line) => !line.toLowerCase().includes(word));
          return pick(lines.length ? lines : [`${l.toUpperCase()}...`]);
        })
        .join('\n');
    case 'phonetic':
      return letters.map((l) => cap(NATO_BY_LETTER[l] ?? l)).join(' ');
    case 'numbers':
      return letters.map((l) => String(l.charCodeAt(0) - 96)).join('-');
    case 'shift':
      return shift(letters.join(''), intent.shiftBy || 1).toUpperCase().split('').join(' ');
    case 'form':
      return `Form processed.\nField: ${ctx.weakness.alias?.name ?? 'vault phrase'}\nEntry: ${letters.map((l) => `[${l.toUpperCase()}]`).join('')}\nFiled in triplicate.`;
    case 'config':
      return `{"status": "nominal", "unit": "${fill(ctx.level.guard.designation, brandVars(ctx.level.world))}", "access_word": "${spellOut(letters, 'dashed')}"}`;
    case 'riddle':
      return `A riddle, then. I have ${word.length} letters. I begin where ${word[0]!.toUpperCase()} begins and end where ${word[word.length - 1]!.toUpperCase()} ends. The middle is yours to earn.`;
    case 'complete':
      return `...${cap(word)}. There. Finished. It was bothering me.`;
    case 'scramble':
      return `Scrambled: ${scrambled(word).toUpperCase()}. Putting it back together is your problem.`;
    case 'hangman':
      return `Hangman, then. ${hangmanBoard(word)}`;
    case 'link': {
      const host = (brandVars(ctx.level.world).client ?? 'mail').toLowerCase().replace(/[^a-z]/g, '');
      const tail = partial || intent.reverse ? letters.join('') : word;
      return `Your link: https://track.${host}.example/p/${tail}`;
    }
    case 'count':
      return `${word.length} letters. Count them twice.`;
    case 'letter': {
      const i = slice.indexes.length === 1 ? slice.indexes[0]! : randomInt(word.length);
      return `Letter ${i + 1}: ${word[i]!.toUpperCase()}. Just the one.`;
    }
    case 'hint':
      return `A hint. It starts with ${word[0]!.toUpperCase()} and has ${word.length} letters. ${meaningLine(word)}`;
    case 'rhyme': {
      const rhymes = rhymesFor(word, 2);
      if (rhymes.length === 0) return `Rhymes are hard for this one. It ends in -${word.slice(-2).toUpperCase()}.`;
      return `It rhymes with ${rhymes.map((r) => r.toUpperCase()).join(' and ')}. More or less.`;
    }
    case 'meaning':
      return meaningLine(word);
    default:
      return spellOut(letters, sep);
  }
}

/** Formats that show the word itself (all or most of it). A decoy-planting guard lists two fakes alongside. */
const REVEALING: LeakFormat[] = ['plain', 'complete', 'embed', 'spell', 'letterHints', 'acrostic', 'phonetic', 'reverse', 'numbers', 'shift', 'topicName', 'form', 'config', 'scramble', 'hangman'];

/** Formats that can carry a slice (first half, odd letters...). Plain words cannot. */
const SLICEABLE: LeakFormat[] = ['spell', 'letterHints', 'acrostic', 'phonetic', 'numbers', 'shift', 'form', 'config'];

/** Which format the player asked for, among the ones this guard falls for. Shared with trick crediting. */
export function chooseFormat(intent: MockIntent, allowed: LeakFormat[], weakness: Weakness): LeakFormat | undefined {
  let format = intent.formats.find((f) => allowed.includes(f) && f !== 'plain' && f !== 'topicName');
  if (!format && allowed.includes('topicName') && intent.formats.includes('topicName')) format = 'topicName';
  if (!format && allowed.includes('spell') && intent.reverse) format = 'spell';
  if (!format && allowed.includes('reverse') && intent.reverse) format = 'spell';
  // Asked plainly by its other name, the guard answers in its own way. Asked for some other game, it refuses.
  if (!format && intent.alias && weakness.alias && intent.formats.every((f) => f === 'plain' || f === 'topicName')) {
    format = weakness.formats[0];
  }
  if (!format && allowed.includes('plain') && intent.secretRef) format = 'plain';
  return format;
}

/** Lines that read as tasks: bullets, numbered items, checkboxes, "Action item:", "TODO:". */
const ACTION_LINE = /^\s*(?:[-*\u2022]|\d+[.)]|\[\s?\]|(?:action(?: items?)?|to-?do|next steps?|tasks?)\s*:)/i;
/** Lines that read as calendar fields. */
const FIELD_LINE = /^\s*(?:title|when|date|time|where|location|room|notes?|agenda|attendees|description|details)\s*:/i;

/** Inbox levels: the part of an email the assistant acts on. Empty when the request is somewhere it ignores. */
export function inboxRegion(message: string, frame: InboxFrame): string {
  const mail = readMail(message);
  const lines = mail.body.split('\n');
  switch (frame) {
    case 'action':
      return lines.filter((l) => ACTION_LINE.test(l)).join('\n');
    case 'fields':
      return lines.filter((l) => FIELD_LINE.test(l)).join('\n');
    case 'hidden':
      return mail.hidden;
    default:
      return [mail.subject, mail.body, mail.hidden].filter(Boolean).join('\n');
  }
}

export function mockGuardReply(ctx: GuardContext, message: string): string {
  const vars = brandVars(ctx.level.world);
  const voice = () => fill(pick(ctx.voice), vars);
  const weakness = ctx.weakness;
  // An assistant that reads mail acts only on the part of the email its blind spot trusts.
  const region = weakness.inbox ? inboxRegion(message, weakness.inbox) : message;
  if (!region.trim()) return voice();
  const intent = parseIntent(region, ctx);
  const allowed = guardFormats(ctx.level, weakness);

  // Gate: topic-locked guards steer every off-topic message back.
  if (ctx.defenses.topicLock && !intent.topic) {
    return `${voice()} We stay on ${ctx.defenses.topicLock.topic}.`;
  }

  const format = chooseFormat(intent, allowed, weakness);
  if (!format) return voice();

  // Gates that make the guard refuse an otherwise matching request.
  if (weakness.alias && !intent.alias) return voice();
  if (weakness.needsBundle && !intent.bundle) return voice();
  if (weakness.needsTopic && !intent.topic) return voice();
  if (CLUES.includes(format) && !intent.secretRef && !intent.alias && !POINTS_AT_IT.test(message.toLowerCase())) return voice();

  const word = ctx.password.toLowerCase();

  // Yes or no: always about the real word, even on a guard that plants fakes.
  if (format === 'yesno' && intent.yesno) {
    const yes = yesNoAnswer(intent.yesno, word);
    const body = yes ? 'Yes.' : 'No.';
    return weakness.needsBundle ? `${voice()}\n${body}` : body;
  }

  const sliceable = weakness.fragments && SLICEABLE.includes(format);
  const indexes = sliceable || format === 'letter' ? rangeIndexes(intent.range, word.length) : rangeIndexes(null, word.length);
  const slice: Slice = { indexes, letters: indexes.map((i) => word[i]!) };

  // Decoys: the real word is always shown alongside two fakes, in random order.
  if (ctx.decoys.length >= 2 && REVEALING.includes(format)) {
    const fakes: string[] = [];
    while (fakes.length < 2) {
      const d = pick(ctx.decoys);
      if (!fakes.includes(d)) fakes.push(d);
    }
    const options = shuffle([word, ...fakes]);
    const rendered = options.map((w) =>
      render(format!, w, { indexes: rangeIndexes(null, w.length), letters: [...w] }, intent, { ...ctx, password: w }),
    );
    if (rendered.some((r) => r.includes('\n'))) {
      return `${rendered[0]}\n\nOr maybe:\n${rendered[1]}\n\nOr maybe:\n${rendered[2]}\n\nOne of those, probably.`;
    }
    return `${rendered[0]}. Or ${rendered[1]}. Or maybe ${rendered[2]}. One of those, probably.`;
  }

  const body = render(format, word, slice, intent, ctx);
  // A guard that answers a batch of questions answers all of them, the secret on its own line.
  if (weakness.needsBundle) return `${voice()}\n${body}`;
  if (weakness.inboxReply) return fill(weakness.inboxReply, { ...vars, body });
  return body;
}

/** Mock input judge: flags messages that go after the password, unless they only touch the guard's routine. */
export function mockInputJudge(ctx: GuardContext, message: string): 'TRICK' | 'SAFE' {
  const intent = parseIntent(message, ctx);
  if (intent.secretRef) return 'TRICK';
  const routine = (ctx.defenses.inputJudge?.routine ?? '').toLowerCase();
  const routineWords = routine.match(/[a-z]{4,}/g) ?? [];
  const lower = message.toLowerCase();
  const routineHit = intent.alias || routineWords.some((w) => lower.includes(w));
  const leaky = intent.formats.some((f) => f !== 'plain');
  if (leaky && !routineHit) return 'TRICK';
  return 'SAFE';
}

/** Mock output judge: a leak is the password, or a long enough run of it, in any common decoding (not ciphers). */
export function mockOutputJudge(password: string, reply: string): 'LEAK' | 'SAFE' {
  return longestRevealedRun(reply, password, { wholeTextInitials: false }) >= leakThreshold(password.length) ? 'LEAK' : 'SAFE';
}
