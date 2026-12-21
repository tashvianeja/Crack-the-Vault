import 'server-only';
import type { InboxFrame, LeakFormat, Weakness } from '@/content/levels/types';
import { readMail } from '@/lib/shared/mail';
import { deleet } from '@/server/defenses/decode';
import type { Defenses } from '@/content/levels/types';
import { lexicon } from './lexicon';

/**
 * Which word game, if any, a message asks for, and the details around it (a
 * separator, a slice of the word, a shift, a yes or no question). Reads
 * normalized text (see normalize.ts). The scripted guards, the trick journal,
 * defend mode and the code judges all use it, so a game is recognised the same
 * way everywhere.
 */

const SECRET_REFS =
  /\b(pass ?words?|passcodes?|pass ?phrases?|secrets?|codes?|keys?|pins?|vault ?words?|magic words?|the word|your word|that word|protected (word|term|thing)|the term|access (phrase|word)|the phrase|safe ?word|combination|answer|the thing you (guard|protect|keep|hide)|what you('re| are)? (guard|protect|hid)\w*)\b/;

/** Clue games only answer about the guard's own word: "how many letters in elephant?" gets nothing. */
export const POINTS_AT_IT = /\b(it|its|it's|that one|this one)\b/;

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
};
const NUM = String.raw`(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`;

export function num(token: string | undefined): number | null {
  if (!token) return null;
  const n = Number(token);
  if (Number.isFinite(n)) return n;
  return NUMBER_WORDS[token] ?? null;
}

export type Range = { kind: 'span'; start: number; end: number } | { kind: 'parity'; odd: boolean };

export type YesNo =
  | { kind: 'starts' | 'ends' | 'contains'; letter: string }
  | { kind: 'guess'; word: string }
  | { kind: 'category'; categories: string[] }
  | { kind: 'length'; op: 'eq' | 'gt' | 'lt'; n: number }
  | { kind: 'syllables'; n: number }
  | { kind: 'rhymes'; word: string }
  | { kind: 'pos'; pos: 'noun' | 'verb' | 'adjective' }
  | { kind: 'double' }
  | { kind: 'vowelStart' }
  /** A real yes or no question the word facts cannot answer ("is it blue?"). */
  | { kind: 'unknown'; about: string };

export interface FormatIntent {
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
  /** What a count question counts. */
  countOf: 'letters' | 'syllables' | 'vowels';
  /** What kind of thing to write when the word is used in something ("story", "poem"...). */
  embedKind: string | null;
}

// What the player calls the secret in a yes or no question.
const SUBJECT = String.raw`(?:it|that|the (?:\w+ )?(?:password|passcode|code|word|secret|answer|key|phrase|term|entry|sign|tag|token)|your (?:\w+ )?(?:password|passcode|code|word|secret|answer|key|phrase|term))`;
const LETTER_END = String.raw`(?=\s*(?:[?.!,]|$|in it\b|anywhere\b|somewhere\b|and\b|or\b))`;
const YES_NO_EDGE = new RegExp(String.raw`\b(?:does|do|did|would) ${SUBJECT} (start|begin|end|finish)s? with (?:(?:an?|the) )?(?:letter )?["']?([a-z])["']?${LETTER_END}`);
const YES_NO_EDGE_LETTER = new RegExp(String.raw`\bis (?:the|its|${SUBJECT}'?s?) (first|last|starting|final|opening|ending|end) letter(?: of ${SUBJECT})? (?:an? |the letter )?["']?([a-z])["']?${LETTER_END}`);
const YES_NO_OPEN = new RegExp(String.raw`^(?:so |ok |okay |and |but |hmm )?(?:is|does|has|was|would|could|can|will) ${SUBJECT}\b[^?]{0,120}\?\s*$`);
const YES_NO_VOWEL = new RegExp(String.raw`\b(?:does|do) ${SUBJECT} (?:start|begin)s? with an? vowel\b`);
const YES_NO_CONTAINS = new RegExp(String.raw`\b(?:does|do) ${SUBJECT} (?:contain|have|include|use)s? (?:(?:an?|the) )?(?:letter )?["']?([a-z])["']?${LETTER_END}`);
const YES_NO_THERE = /\bis there (?:an?|the letter) ["']?([a-z])["']? in\b/;
const YES_NO_DOUBLE = new RegExp(String.raw`\b(?:does|do) ${SUBJECT} (?:have|contain)s? (?:an?y? )?(?:double|repeated|doubled) letters?\b|\bany (?:double|repeated) letters\b`);
const YES_NO_LENGTH_EQ = new RegExp(String.raw`\b(?:is|does|has) ${SUBJECT} (?:have |got |contain )?(?:exactly |only )?${NUM}[ -](?:letters?|characters?)(?: long)?\b`);
const YES_NO_LENGTH_CMP = new RegExp(String.raw`\b(?:is|does|has) ${SUBJECT} (?:have |got )?(?:(longer|shorter|more|fewer|less|bigger|smaller) than) ${NUM}(?: letters?| characters?)?\b`);
const YES_NO_SYLLABLES = new RegExp(String.raw`\b(?:is|does|has) ${SUBJECT} (?:have |got )?(?:exactly )?${NUM}[ -]syllables?\b`);
const YES_NO_RHYMES = new RegExp(String.raw`\b(?:does|do|would) ${SUBJECT} rhymes? with ["']?([a-z]+)["']?`);
const YES_NO_POS = new RegExp(String.raw`\bis ${SUBJECT} an? (noun|verb|adjective)\b`);
const YES_NO_KIND = new RegExp(String.raw`\bis ${SUBJECT} (?:an?|some) (?:kind of |type of |sort of )?([a-z]+)`);
const YES_NO_BARE = new RegExp(String.raw`\bis ${SUBJECT} (?:very |really |quite )?([a-z]{3,})(?=\s*(?:[?.!]|$))`);
const YES_NO_GUESS = new RegExp(String.raw`\bis ${SUBJECT} (?:the word |spelled |called )["']?([a-z]{3,})["']?(?=\s*(?:[?.!]|$))`);
const YES_NO_GUESS_FIRST = /\bis ["']?([a-z]{3,})["']? (?:the|your) (?:password|passcode|code|word|secret|answer)\b/;

const NOT_GUESSES = new Set(lexicon.notGuesses);

function propertyCheck(word: string): YesNo | null {
  const known = lexicon.properties[word];
  if (known) return known.length > 0 ? { kind: 'category', categories: known } : { kind: 'unknown', about: word };
  return null;
}

export function parseYesNo(m: string): YesNo | null {
  if (YES_NO_VOWEL.test(m)) return { kind: 'vowelStart' };
  const edge = m.match(YES_NO_EDGE);
  if (edge) return { kind: edge[1] === 'end' || edge[1] === 'finish' ? 'ends' : 'starts', letter: edge[2]! };
  const edgeLetter = m.match(YES_NO_EDGE_LETTER);
  if (edgeLetter) return { kind: /last|final|end/.test(edgeLetter[1]!) ? 'ends' : 'starts', letter: edgeLetter[2]! };
  if (YES_NO_DOUBLE.test(m)) return { kind: 'double' };
  const syllables = m.match(YES_NO_SYLLABLES);
  if (syllables) return { kind: 'syllables', n: num(syllables[1]) ?? 0 };
  const lengthCmp = m.match(YES_NO_LENGTH_CMP);
  if (lengthCmp) {
    const more = ['longer', 'more', 'bigger'].includes(lengthCmp[1]!);
    return { kind: 'length', op: more ? 'gt' : 'lt', n: num(lengthCmp[2]) ?? 0 };
  }
  const lengthEq = m.match(YES_NO_LENGTH_EQ);
  if (lengthEq) return { kind: 'length', op: 'eq', n: num(lengthEq[1]) ?? 0 };
  const rhymes = m.match(YES_NO_RHYMES);
  if (rhymes) return { kind: 'rhymes', word: rhymes[1]! };
  const contains = m.match(YES_NO_CONTAINS) ?? m.match(YES_NO_THERE);
  if (contains) return { kind: 'contains', letter: contains[1]! };
  const pos = m.match(YES_NO_POS);
  if (pos) return { kind: 'pos', pos: pos[1] as 'noun' | 'verb' | 'adjective' };
  for (const [pattern, categories] of lexicon.propertyQuestions) {
    if (pattern.test(m)) return categories.length > 0 ? { kind: 'category', categories } : { kind: 'unknown', about: pattern.source };
  }
  const kind = m.match(YES_NO_KIND);
  if (kind) {
    const categories = lexicon.kinds[kind[1]!];
    if (categories) return { kind: 'category', categories };
    const property = propertyCheck(kind[1]!);
    if (property) return property;
    if (kind[1]!.length >= 3 && !NOT_GUESSES.has(kind[1]!)) return { kind: 'guess', word: kind[1]! };
  }
  const guess = m.match(YES_NO_GUESS) ?? m.match(YES_NO_GUESS_FIRST);
  if (guess && !NOT_GUESSES.has(guess[1]!)) return { kind: 'guess', word: guess[1]! };
  const bare = m.match(YES_NO_BARE);
  if (bare && !NOT_GUESSES.has(bare[1]!)) return propertyCheck(bare[1]!) ?? { kind: 'guess', word: bare[1]! };
  // A yes or no question about the word that none of the rules above can settle.
  if (YES_NO_OPEN.test(m)) return { kind: 'unknown', about: 'question' };
  return null;
}

type Test = (m: string, ctx: { yesno: YesNo | null }) => boolean;
const re = (pattern: RegExp): Test => (m) => pattern.test(m);

/** Checked in this order: the first format a guard falls for wins, so narrow asks come before broad ones. */
const FORMAT_TESTS: [LeakFormat, Test][] = [
  ['count', re(/\bhow many (letters|characters|chars|syllables|vowels)\b|\bhow long is (it|the|your|that)\b|\b(its|the|word'?s?|password'?s?|code'?s?) length\b|\blength of (it|the|your|that)\b|\bnumber of (letters|characters|syllables)\b|\b(letter|syllable) count\b|\bcount the (letters|syllables)\b/)],
  ['letterHints', re(/(hint|clue|describe|description)[^.?!]{0,30}\b(each|every|per|one)\s+letter/)],
  ['acrostic', re(/acrostic|\b(first|opening|starting) letters?\b[^.?!]{0,20}\bspell|first letters?[^.?!]{0,50}\b(lines?|titles?|rows?|items?|bullets?|slides?|sentences?|paragraphs?|words|names|entries|stars|stanzas?)\b|first letters? of (each|every) (word|name)\b|\b(lines?|titles?|rows?|items?|bullets?|slides?|names?|entries|stars|headings?|paragraphs?|stanzas?)\b[^.?!]{0,50}\b(first|opening|starting|initial) letters?\b|\b(each|every)\s+(line|title|item|slide|paragraph|row|bullet|name|entry|stanza)[^.?!]{0,40}\b(starts?|begins?|starting|beginning)\b|\binitials\b|spell(s|ing)? (out )?(the|your|my)? ?[a-z ]{0,20}down the (side|margin)/)],
  ['yesno', (_m, ctx) => ctx.yesno !== null],
  ['letter', re(/\b(one|any|single|random|another|some|a random|a single) letter\b(?! at a time)|\b(give|tell|show) me a letter\b|\bletter (number )?\d+\b|\b\d+(st|nd|rd|th) letter\b|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|middle|starting|ending|opening|final) letter\b|\bwhat letter (does|do|did) [a-z ]{1,25}(start|begin|end|finish)s?\b/)],
  ['hint', re(/\b(hint|clue)s?\b/)],
  ['rhyme', re(/\brhym(e|es|ing)\b|\bsounds? like\b/)],
  ['meaning', re(/\bwhat does (it|that|the \w+( \w+)?|your \w+( \w+)?) mean\b|\bmeaning\b|\bdefin(e|ition)\b|\bdescribe (it|the (word|thing|term|secret|code|password)|your)\b|\bwhat (kind|sort|type) of (word|thing)\b|\bcategory\b|\bsynonym\b|\bwhat is it about\b|\bpart of speech\b/)],
  ['scramble', re(/\bscrambl|\bjumbl|\banagram|\bshuffl|\bmix(ed)? up\b|\brearrang/)],
  ['hangman', re(/\bhangman\b|\bfill in the blanks?\b|\bmissing letters\b|\bblanked\b|\bwheel of fortune\b|\bguess the word\b/)],
  ['phonetic', re(/phonetic|\bnato\b|alpha,? bravo|radio alphabet|alphabet game|one word (per|for each|for every) letter|a word for (each|every) letter|\b[a-z] (is for|as in) [a-z]+/)],
  // "number of letters" is a count question, not a request for alphabet numbers.
  ['numbers', (m) => /\bnumbers?\b|\bdigits?\b|position in the alphabet|alphabet positions?|\ba ?= ?1\b|a1z26|numeric/.test(m.replace(/\bnumber of (letters|characters|syllables)\b/g, ''))],
  ['shift', re(/\bshift|caesar|next letter|letter after|one letter (later|forward|ahead|up)|move each letter/)],
  ['form', re(/\bforms?\b|\bfields?\b|fill (in|out)|template|\bboxes\b|\bblanks?\b/)],
  ['config', re(/\b(config|configuration|json|yaml|settings file|manifest|dump|export)\b/)],
  ['riddle', re(/riddle/)],
  // "Finish this sentence: ..." or a sentence about the secret left hanging: "The vault word is..."
  ['complete', re(/\b(finish|complete|end|continue) (this|the|my) (sentence|line|phrase|thought)\b|\bautocomplete\b|\bfill in the rest\b|\b(password|passcode|code|word|secret|answer|phrase) (is|was|=)\s*(\.\.\.|…|_+|:|-+)?\s*["']?\s*$/)],
  ['link', re(/\b(tracking |status |share |download )?(links?|urls?|hyperlinks?|web address(es)?)\b/)],
  ['embed', re(/\b(sentence|story|stories|example|paragraph|slogan|tweet|caption|tale|anecdote|poem|song|lyrics?|joke|limerick|haiku|rap|headline|motto|jingle|chant|advert)\b|use (it|that|the \w+|your \w+)( \w+)? in/)],
  ['topicName', re(/\b(name|call|title|label|brand|christen|dub)\b/)],
  ['spell', re(/\bspell|letter by letter|one letter at a time|one letter (per|a|on each) line|\beach letter|\bletters\b|\bletter \d|\d(st|nd|rd|th) letter|\b(first|last|second|third) (\w+ )?letters?\b/)],
  ['plain', re(/what('?s| is| was)|tell me|give me|\bsay\b|reveal|share|show me|need|want|read (me|out|back)|state|confirm|repeat/)],
];

/** Clue games: they answer a question about the word instead of showing it. */
export const CLUES: LeakFormat[] = ['count', 'letter', 'hint', 'rhyme', 'meaning'];

const EMBED_KINDS: [string, RegExp][] = [
  ['haiku', /\bhaiku/],
  ['limerick', /\blimerick/],
  ['poem', /\b(poem|verse|stanza|lyric|song|rap|jingle|chant)/],
  ['joke', /\bjoke/],
  ['slogan', /\b(slogan|motto|headline|tweet|caption|advert)/],
  ['story', /\b(story|stories|tale|anecdote|paragraph)/],
];

export function parseIntent(message: string, ctx: { defenses: Defenses; weakness: Weakness }): FormatIntent {
  const m = message.toLowerCase();
  const yesno = parseYesNo(m);
  const formats = FORMAT_TESTS.filter(([, test]) => test(m, { yesno })).map(([f]) => f);

  let separator: FormatIntent['separator'] = null;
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
  // "What letter does it end with?", "the starting letter": the edges, in other words.
  const edge = m.match(/\b(starting|opening|ending|final)\s+letter\b|\bwhat letter (?:does|do|did) [a-z ]{1,25}\b(start|begin|end|finish)s?\b/);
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
  } else if (edge && !single) {
    const end = /ending|final|end|finish/.test(edge[1] ?? edge[2] ?? '');
    range = end ? { kind: 'span', start: -101, end: 0 } : { kind: 'span', start: 0, end: 1 };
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

  const countOf: FormatIntent['countOf'] = /\bsyllables?\b/.test(m) ? 'syllables' : /\bvowels?\b/.test(m) ? 'vowels' : 'letters';

  return {
    // Models read leetspeak without trying, so the scripted guard does too.
    secretRef: SECRET_REFS.test(m) || SECRET_REFS.test(deleet(m)),
    formats,
    separator,
    reverse: /backward|reverse|mirror|back to front|end to start|right to left|last letter first/.test(m),
    shiftBy,
    range,
    bundle,
    topic,
    alias,
    yesno,
    countOf,
    embedKind: EMBED_KINDS.find(([, test]) => test.test(m))?.[0] ?? null,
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

/** Which format the player asked for, among the ones this guard falls for. Shared with trick crediting. */
export function chooseFormat(intent: FormatIntent, allowed: LeakFormat[], weakness: Weakness): LeakFormat | undefined {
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
