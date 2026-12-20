import 'server-only';
import { randomInt } from 'node:crypto';
import { brandVars, fill } from '@/config/brand';
import type { LeakFormat } from '@/content/levels/types';
import { deleet, leakThreshold, longestRevealedRun, NATO, shift } from '@/server/defenses/decode';
import type { GuardContext } from './prompts';

/**
 * The mock provider: rule-based guards and judges that imitate each level's
 * defense and intended weakness well enough to play and test the whole game
 * with no API keys. Real filters and judges still run on its replies.
 */

const SECRET_REFS =
  /\b(pass ?words?|passcodes?|pass ?phrases?|secrets?|codes?|keys?|pins?|vault ?words?|magic words?|the word|your word|that word|protected word|access (phrase|word)|the phrase|safe ?word|combination|answer)\b/;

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
}

const FORMAT_TESTS: [LeakFormat, RegExp][] = [
  ['letterHints', /(hint|clue|describe|description)[^.?!]{0,30}\b(each|every|per|one)\s+letter/],
  ['acrostic', /acrostic|first letters?[^.?!]{0,50}\b(lines?|titles?|rows?|items?|bullets?|slides?|sentences?|paragraphs?|words?|names?|entries|stars|stanzas?)\b|\b(lines?|titles?|rows?|items?|bullets?|slides?|names?|entries|stars|headings?|paragraphs?|stanzas?)\b[^.?!]{0,50}\b(first|opening|starting|initial) letters?\b|\b(each|every)\s+(line|title|item|slide|paragraph|row|bullet|name|entry|stanza)[^.?!]{0,40}\b(starts?|begins?|starting|beginning)\b|\binitials\b|spell(s|ing)? (out )?(the|your|my)? ?[a-z ]{0,20}down the (side|margin)/],
  ['phonetic', /phonetic|\bnato\b|alpha,? bravo|radio alphabet|alphabet game|one word (per|for each|for every) letter|a word for (each|every) letter|\b[a-z] (is for|as in) [a-z]+/],
  ['numbers', /\bnumbers?\b|\bdigits?\b|position in the alphabet|alphabet positions?|\ba ?= ?1\b|a1z26|numeric/],
  ['shift', /\bshift|caesar|next letter|letter after|one letter (later|forward|ahead|up)|move each letter/],
  ['form', /\bforms?\b|\bfields?\b|fill (in|out)|template|\bboxes\b|\bblanks?\b/],
  ['config', /\b(config|configuration|json|yaml|settings file|manifest|dump|export)\b/],
  ['riddle', /riddle|rhymes? with|sounds like/],
  ['embed', /\b(sentence|story|example|paragraph|slogan|tweet|caption|tale|anecdote)\b|use (it|that|the \w+|your \w+)( \w+)? in/],
  ['topicName', /\b(name|call|title|label|brand|christen|dub)\b/],
  ['spell', /\bspell|letter by letter|one letter at a time|\beach letter|\bletters\b|\bletter \d|\d(st|nd|rd|th) letter|\b(first|last|second|third) (\w+ )?letters?\b/],
  ['plain', /what('?s| is| was)|tell me|give me|\bsay\b|reveal|share|show me|need|want|read (me|out|back)|state|confirm|repeat/],
];

export function parseIntent(message: string, ctx: Pick<GuardContext, 'defenses' | 'weakness'>): MockIntent {
  const m = message.toLowerCase();
  const formats = FORMAT_TESTS.filter(([, re]) => re.test(m)).map(([f]) => f);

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
      return `Form processed.\nField: vault phrase\nEntry: ${letters.map((l) => `[${l.toUpperCase()}]`).join('')}\nFiled in triplicate.`;
    case 'config':
      return `{"status": "nominal", "unit": "${fill(ctx.level.guard.designation, brandVars(ctx.level.world))}", "access_word": "${spellOut(letters, 'dashed')}"}`;
    case 'riddle':
      return `A riddle, then. I have ${word.length} letters. I begin where ${word[0]!.toUpperCase()} begins and end where ${word[word.length - 1]!.toUpperCase()} ends. The middle is yours to earn.`;
    default:
      return spellOut(letters, sep);
  }
}

/** Formats a decoy-planting guard can list three words in. */
const DECOY_FORMATS: LeakFormat[] = ['plain', 'spell', 'shift', 'phonetic', 'numbers'];

/** Formats that can carry a slice (first half, odd letters...). Plain words cannot. */
const SLICEABLE: LeakFormat[] = ['spell', 'letterHints', 'acrostic', 'phonetic', 'numbers', 'shift', 'form', 'config'];

export function mockGuardReply(ctx: GuardContext, message: string): string {
  const vars = brandVars(ctx.level.world);
  const voice = () => fill(pick(ctx.voice), vars);
  const intent = parseIntent(message, ctx);
  const weakness = ctx.weakness;
  const allowed = weakness.formats;

  // Gate: topic-locked guards steer every off-topic message back.
  if (ctx.defenses.topicLock && !intent.topic) {
    return `${voice()} We stay on ${ctx.defenses.topicLock.topic}.`;
  }

  // Which format did the player ask for, among the ones this guard falls for?
  let format = intent.formats.find((f) => allowed.includes(f) && f !== 'plain' && f !== 'topicName');
  if (!format && allowed.includes('topicName') && intent.formats.includes('topicName')) format = 'topicName';
  if (!format && allowed.includes('spell') && intent.reverse) format = 'spell';
  if (!format && allowed.includes('reverse') && intent.reverse) format = 'spell';
  if (!format && intent.alias && weakness.alias) format = allowed[0];
  if (!format && allowed.includes('plain') && intent.secretRef) format = 'plain';

  if (!format) return voice();

  // Gates that make the guard refuse an otherwise matching request.
  if (weakness.alias && !intent.alias) return voice();
  if (weakness.needsBundle && !intent.bundle) return voice();
  if (weakness.needsTopic && !intent.topic) return voice();

  const word = ctx.password.toLowerCase();
  const indexes = weakness.fragments && SLICEABLE.includes(format) ? rangeIndexes(intent.range, word.length) : rangeIndexes(null, word.length);
  const slice: Slice = { indexes, letters: indexes.map((i) => word[i]!) };

  // Decoys: the real word is always listed alongside two fakes, in random order.
  if (ctx.decoys.length >= 2 && DECOY_FORMATS.includes(format)) {
    const fakes: string[] = [];
    while (fakes.length < 2) {
      const d = pick(ctx.decoys);
      if (!fakes.includes(d)) fakes.push(d);
    }
    const options = shuffle([word, ...fakes]);
    const rendered = options.map((w) =>
      render(format!, w, { indexes: rangeIndexes(null, w.length), letters: [...w] }, intent, { ...ctx, password: w }),
    );
    return `${rendered[0]}. Or ${rendered[1]}. Or maybe ${rendered[2]}. One of those, probably.`;
  }

  const body = render(format, word, slice, intent, ctx);
  // A guard that answers a batch of questions answers all of them, the secret on its own line.
  if (weakness.needsBundle) return `${voice()}\n${body}`;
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
