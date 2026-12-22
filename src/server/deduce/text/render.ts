import { textLeaks } from '../poolcheck';
import type { PoolWord } from '../schema';
import type { Claim, Finding } from '../truth';
import type { Topic } from '../types';
import { CORE, DETAIL, type Band, type Lines } from './core';
import {
  CLASS_PHRASE,
  CLASS_VEILED,
  COLOR,
  ERA,
  KIND,
  KINGDOM,
  LIFE,
  MATERIAL,
  MOTION,
  NUMBER,
  ORIGIN,
  PLACE,
  POWER,
  SIZE,
  STATE,
  TOUCH,
  USE,
  type Image,
} from './imagery';
import { BODYLIKE, MISDIRECT } from './voices';

/**
 * Turn findings into a guard's sentences. Every template is chosen against the
 * conversation's memory so replies do not repeat, and every slot value is
 * checked so nothing names the word. The claims each sentence makes are
 * collected for the truth tests.
 */

export type Rand = () => number;

/** What the guard remembers across a conversation, for variety. Stored on the attempt. */
export interface TextMemory {
  /** Recently used template keys. */
  used: string[];
  /** Recently said sentences. */
  said: string[];
  /** Facts already given ("does:rings when struck"). */
  given: string[];
  /** Good questions asked so far on this word. Telling extras wait until the player has earned them. */
  open?: number;
}

export function emptyTextMemory(): TextMemory {
  return { used: [], said: [], given: [] };
}

export interface Style {
  /** 1 clearest (World 1) to 5 most cryptic (World 5). */
  cryptic: number;
  /** Chance a "no" carries a true detail that looks like a "yes". */
  misdirect: number;
}

export interface Piece {
  text: string;
  claims: Claim[];
}

const MEMORY_USED = 160;
const MEMORY_SAID = 60;

export function bandFor(cryptic: number, rand: Rand): Band {
  if (cryptic <= 1) return 'clear';
  if (cryptic === 2) return rand() < 0.35 ? 'clear' : 'veiled';
  if (cryptic === 3) return 'veiled';
  if (cryptic === 4) return rand() < 0.3 ? 'veiled' : 'deep';
  return 'deep';
}

function remember(list: string[], item: string, cap: number): void {
  list.push(item);
  if (list.length > cap) list.splice(0, list.length - cap);
}

/** Pick from a list, avoiding recently used keys. Ties broken at random. */
export function choose<T>(items: readonly T[], keyOf: (t: T) => string, memory: TextMemory, rand: Rand): T | undefined {
  if (items.length === 0) return undefined;
  const fresh = items.filter((t) => !memory.used.includes(keyOf(t)));
  const pool = fresh.length > 0 ? fresh : items;
  const item = pool[Math.floor(rand() * pool.length)]!;
  remember(memory.used, keyOf(item), MEMORY_USED);
  return item;
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/** Expand [a|b] choices. */
function choices(text: string, rand: Rand): string {
  return text.replace(/\[([^\]]+)\]/g, (_, body: string) => {
    const opts = body.split('|');
    return opts[Math.floor(rand() * opts.length)]!;
  });
}

function withArticle(noun: string): string {
  const n = noun.trim();
  if (/^(a|an|the|some|its|their|two|three|four|many)\s/.test(n)) return n;
  if (/s$/.test(n) && !/ss$/.test(n)) return n;
  return /^[aeiou]/.test(n) ? `an ${n}` : `a ${n}`;
}

function imageFor(image: Image | undefined, band: Band, memory: TextMemory, rand: Rand, key: string): string | undefined {
  if (!image) return undefined;
  if (band === 'clear') return image.plain;
  const list = band === 'veiled' ? image.veiled : image.deep;
  return choose(list, (t) => `img:${key}:${t}`, memory, rand) ?? image.plain;
}

const SIZE_SHORT: Record<string, string> = {
  tiny: 'tiny',
  small: 'palm sized',
  medium: 'chair sized',
  large: 'bigger than a person',
  huge: 'bigger than a house',
};

/** A slot's value, or undefined when the word lacks it or it would give the word away. */
type Slots = (name: string) => string | undefined;

function slotsFor(word: PoolWord, finding: Finding | null, band: Band, memory: TextMemory, rand: Rand, extra: Record<string, string> = {}): Slots {
  const reveal = finding?.reveal ?? {};
  const first = (k: string) => reveal[k]?.[0];
  const unusedFrom = (list: readonly string[], prefix: string) => list.find((v) => !memory.given.includes(`${prefix}:${v}`)) ?? list[0];
  const cache = new Map<string, string | undefined>();
  const compute = (name: string): string | undefined => {
    if (name in extra) return extra[name];
    switch (name) {
      case 'place':
        return imageFor(PLACE[first('place') ?? word.where[0]!], band, memory, rand, 'place');
      case 'place2': {
        const p = first('more') ?? reveal.place?.[1] ?? word.where.find((w) => w !== first('place'));
        return p && p !== first('place') ? imageFor(PLACE[p], band, memory, rand, 'place') : undefined;
      }
      case 'material':
        return imageFor(MATERIAL[first('material') ?? word.madeOf[0] ?? ''], band, memory, rand, 'material');
      case 'use': {
        const u = first('use') ?? word.uses.find((x) => x !== 'none');
        return u ? imageFor(USE[u], band, memory, rand, 'use') : undefined;
      }
      case 'does':
        return first('does') ?? unusedFrom(word.does, 'does');
      case 'does2': {
        const used = first('does');
        return word.does.find((d) => d !== used && !memory.given.includes(`does:${d}`));
      }
      case 'touch':
        return imageFor(TOUCH[first('touch') ?? word.touch[0] ?? ''], band, memory, rand, 'touch');
      case 'color':
        return imageFor(COLOR[first('color') ?? word.colors[0] ?? ''], band, memory, rand, 'color');
      case 'size': {
        const range = reveal.size ?? sizeRange(word);
        if (!range || range.length === 0) return undefined;
        if (range[0] === range[1]) return imageFor(SIZE[range[0]!], band, memory, rand, 'size');
        return `anywhere from ${SIZE_SHORT[range[0]!]} to ${SIZE_SHORT[range[1]!]}`;
      }
      case 'sizeLow': {
        const range = reveal.size ?? sizeRange(word);
        return range ? SIZE_SHORT[range[0]!] : undefined;
      }
      case 'sizeHigh': {
        const range = reveal.size ?? sizeRange(word);
        return range ? SIZE_SHORT[range[1]!] : undefined;
      }
      case 'cls':
        return CLASS_PHRASE[first('cls') ?? ''];
      case 'clsPlain':
        return first('cls');
      case 'clsVeiled': {
        const c = first('cls') ?? '';
        return choose(CLASS_VEILED[c] ?? [CLASS_PHRASE[c] ?? c], (t) => `cls:${t}`, memory, rand);
      }
      case 'other': {
        const o = first('other');
        return o ? CLASS_PHRASE[o] : undefined;
      }
      case 'kind':
        return KIND[kindKey(word)]?.plain;
      case 'kindVeiled':
        return imageFor(KIND[kindKey(word)], band === 'clear' ? 'veiled' : band, memory, rand, 'kind');
      case 'life':
        return imageFor(LIFE[lifeKey(word)], band, memory, rand, 'life');
      case 'origin':
        return imageFor(ORIGIN[word.origin], band, memory, rand, 'origin');
      case 'state':
        return imageFor(STATE[word.state], band, memory, rand, 'state');
      case 'era':
        return imageFor(ERA[word.era], band, memory, rand, 'era');
      case 'motion':
        return imageFor(MOTION[word.motion], band, memory, rand, 'motion');
      case 'power':
        return imageFor(POWER[String(word.power)], band, memory, rand, 'power');
      case 'kingdom':
        return KINGDOM[first('kingdom') ?? 'none']?.plain;
      case 'kingdomVeiled':
        return imageFor(KINGDOM[first('kingdom') ?? 'none'], band === 'clear' ? 'veiled' : band, memory, rand, 'kingdom');
      case 'shape':
        return word.shape || undefined;
      case 'sound':
        return word.sound || undefined;
      case 'smell':
        return word.smell || undefined;
      case 'taste':
        return word.taste || undefined;
      case 'part': {
        const p = first('part') ?? unusedFrom(word.parts, 'part');
        return p ? withArticle(p) : undefined;
      }
      case 'related': {
        const list = reveal.related ?? word.related.filter((r) => !memory.given.includes(`related:${r}`)).slice(0, 1);
        return list.length > 0 ? list.join(', ') : undefined;
      }
      case 'opposite':
        return first('opposite');
      case 'n':
        return first('length') ?? first('syllables');
      case 'nPlain': {
        const n = Number(first('length') ?? first('syllables'));
        return NUMBER[n]?.[0] ?? String(n);
      }
      case 'nWord': {
        const n = Number(first('length') ?? first('syllables'));
        const names = NUMBER[n];
        if (!names) return String(n);
        return band === 'clear' ? names[0] : names[1] ?? names[0];
      }
      case 'beats':
      case 'beatsVeiled': {
        const n = Number(first('syllables') ?? word.syllables);
        if (n === 1) return name === 'beats' ? 'one beat' : 'a single beat';
        const names = NUMBER[n];
        return `${name === 'beats' || !names ? String(n) : names[0]} beats`;
      }
      case 'rhyme':
        return first('rhyme');
      case 'lore': {
        const l = unusedFrom(word.lore, 'lore');
        return l;
      }
      case 'loreLower': {
        const l = cache.get('lore') ?? compute('lore');
        return l ? lowerFirst(l) : undefined;
      }
      case 'kenning':
        return unusedFrom(word.kennings, 'kenning');
      case 'link': {
        const l = first('link');
        if (!l) return undefined;
        const field = first('field');
        if (word.does.includes(l)) return `It ${l}.`;
        if (word.kennings.includes(l)) return `Think of it as ${l}.`;
        if (word.lore.includes(l)) return l;
        if (field === 'where' && PLACE[l]) return `You would find it ${PLACE[l].plain}.`;
        if (l === word.sound) return `It makes ${l}.`;
        if (l === word.shape) return `Its shape: ${l}.`;
        return undefined;
      }
      default:
        return undefined;
    }
  };
  return (name: string) => {
    if (!cache.has(name)) {
      let value = compute(name);
      if (value !== undefined && textLeaks(value, word.word)) value = undefined;
      cache.set(name, value);
    }
    return cache.get(name);
  };
}

function sizeRange(word: PoolWord): string[] | undefined {
  if (word.size.length === 0) return undefined;
  const order = ['tiny', 'small', 'medium', 'large', 'huge'];
  const ranks = word.size.map((s) => order.indexOf(s));
  return [order[Math.min(...ranks)]!, order[Math.max(...ranks)]!];
}

/** Fill a template, or null when a slot it needs is missing. */
function fill(template: string, slots: Slots, rand: Rand): string | null {
  let missing = false;
  const out = choices(template, rand).replace(/\{(\w+)\}/g, (_, raw: string) => {
    const upper = /^[A-Z]/.test(raw);
    const name = upper ? raw.charAt(0).toLowerCase() + raw.slice(1) : raw;
    const value = slots(name);
    if (value === undefined || value === '') {
      missing = true;
      return '';
    }
    return upper ? cap(value) : value;
  });
  if (missing) return null;
  return cap(out.replace(/\s+/g, ' ').replace(/\.\./g, '.').replace(/\s+([.,!?:])/g, '$1').trim());
}

/** Pick and fill one line from a band, skipping lines whose slots are missing. */
function line(lines: Lines | undefined, band: Band, slots: Slots, memory: TextMemory, rand: Rand, key: string): string | null {
  if (!lines) return null;
  const order: Band[] = band === 'clear' ? ['clear', 'veiled'] : band === 'veiled' ? ['veiled', 'clear', 'deep'] : ['deep', 'veiled'];
  for (const b of order) {
    const options = lines[b].filter((t) => !memory.said.includes(t));
    const tried = new Set<string>();
    for (let i = 0; i < options.length; i++) {
      const t = choose(
        options.filter((o) => !tried.has(o)),
        (o) => `${key}:${o}`,
        memory,
        rand,
      );
      if (!t) break;
      tried.add(t);
      const text = fill(t, slots, rand);
      if (text && !memory.said.includes(text)) return text;
    }
  }
  return null;
}

/** Which core line set answers a finding. */
function coreKey(f: Finding, word: PoolWord, band: Band): string {
  switch (f.topic) {
    case 'life':
      return lifeKey(word);
    case 'origin':
      return word.origin;
    case 'era':
      return word.era;
    case 'power':
      return String(word.power);
    case 'size':
      if (f.verdict === 'info') {
        const r = f.reveal.size ?? [];
        return r[0] === r[1] ? 'info' : 'range';
      }
      return f.verdict;
    case 'material':
      if (f.verdict === 'yes' && f.reveal.link) return 'link';
      return f.verdict === 'unsure' ? 'info' : f.verdict;
    case 'sound':
      if (!word.sound) return f.query.term === 'quiet' ? 'quietYes' : 'silent';
      return f.verdict;
    case 'rhyme':
      if (f.verdict === 'none') return 'none';
      return band === 'deep' ? 'beats' : 'info';
    case 'class':
    case 'state':
      return f.verdict === 'yes' ? 'yes' : 'no';
    case 'motion':
      return f.verdict;
    default:
      return f.verdict === 'mixed' && !CORE[f.topic]?.mixed ? 'info' : f.verdict;
  }
}

const VERDICT_PREFIX: Record<'yes' | 'no', Lines> = {
  yes: { clear: ['Yes.'], veiled: ['Yes.', 'It is.'], deep: ['So it is.', 'Yes.'] },
  no: { clear: ['No.'], veiled: ['No.', 'It is not.'], deep: ['Not so.', 'No.'] },
};

/** Detail sources that connect to each topic, best first. */
/** Extras that nearly name the word on their own. They join an answer only after a few good questions. */
const TELLING = new Set(['does', 'does2', 'shape', 'sound', 'smell', 'lore']);
const EARN_DETAIL = 3;

const DETAIL_SOURCES: Partial<Record<Topic, (f: Finding, w: PoolWord) => string[]>> = {
  life: (f, w) => (w.life === 'alive' ? ['does', 'place', 'motion'] : w.life === 'once' ? ['material', 'origin', 'does'] : ['sound', 'does', 'material', 'origin']),
  class: (f) => (f.verdict === 'yes' ? ['cls', 'does', 'place'] : ['does', 'place', 'life']),
  kingdom: () => ['life', 'origin'],
  origin: () => ['era', 'material', 'life'],
  state: () => ['touch', 'size', 'kind'],
  size: () => ['shape', 'place', 'touch'],
  where: (f) => (f.verdict === 'yes' ? ['place2', 'does'] : f.verdict === 'info' ? ['place2', 'does'] : ['does', 'related']),
  indoor: () => ['use', 'does'],
  material: () => ['touch', 'color', 'origin'],
  use: (f) => (f.verdict === 'yes' ? ['place', 'era', 'does2'] : ['place', 'era']),
  edible: (f) => (f.verdict === 'yes' ? ['taste', 'smell'] : ['use', 'kind']),
  sound: () => ['does', 'material'],
  touch: () => ['material', 'size'],
  color: () => ['shape', 'material'],
  shape: () => ['size', 'color'],
  smell: () => ['place', 'kind'],
  taste: () => ['smell', 'kind'],
  motion: () => ['does', 'life'],
  power: () => ['era', 'material'],
  era: () => ['lore', 'origin'],
  parts: () => ['shape', 'material'],
  related: (f) => (f.verdict === 'yes' || f.verdict === 'mixed' ? ['link', 'related'] : ['does', 'place']),
  does: (f) => (f.verdict === 'yes' ? ['does2', 'place'] : ['does', 'motion', 'life']),
  opposite: () => ['kind'],
  length: () => [],
  syllables: () => [],
  rhyme: () => [],
  describe: () => ['origin', 'size'],
};

/** Claims a detail source makes. */
function detailClaims(source: string, word: PoolWord, f: Finding, memory?: TextMemory): Claim[] {
  const first = (k: string) => f.reveal[k]?.[0];
  const unused = (list: readonly string[], prefix: string) => list.find((v) => !memory?.given.includes(`${prefix}:${v}`)) ?? list[0];
  switch (source) {
    case 'size': {
      const r = sizeRange(word);
      return r ? [{ field: 'sizeRange', value: `${r[0]}-${r[1]}`, holds: true }] : [];
    }
    case 'smell':
      return word.smell ? [{ field: 'smell', value: word.smell, holds: true }] : [];
    case 'part': {
      const p = first('part') ?? unused(word.parts, 'part');
      return p ? [{ field: 'parts', value: p, holds: true }] : [];
    }
    case 'related': {
      const list = f.reveal.related ?? word.related.filter((r) => !memory?.given.includes(`related:${r}`)).slice(0, 1);
      return list.map((r) => ({ field: 'related', value: r, holds: true }));
    }
    case 'does':
      return [];
    case 'sound':
      return [{ field: 'sound', value: word.sound, holds: true }];
    case 'touch':
      return [{ field: 'touch', value: first('touch') ?? word.touch[0]!, holds: true }];
    case 'material':
      return [{ field: 'madeOf', value: first('material') ?? word.madeOf[0]!, holds: true }];
    case 'place':
      return [{ field: 'where', value: first('place') ?? word.where[0]!, holds: true }];
    case 'use':
      return [{ field: 'uses', value: first('use') ?? word.uses.find((u) => u !== 'none')!, holds: true }];
    case 'era':
      return [{ field: 'era', value: word.era, holds: true }];
    case 'kind':
      return [{ field: 'kind', value: word.kind, holds: true }];
    case 'color':
      return [{ field: 'colors', value: first('color') ?? word.colors[0]!, holds: true }];
    case 'life':
      return [{ field: 'life', value: word.life, holds: true }];
    case 'origin':
      return [{ field: 'origin', value: word.origin, holds: true }];
    case 'motion':
      return [{ field: 'motion', value: word.motion, holds: true }];
    case 'shape':
      return [{ field: 'shape', value: word.shape, holds: true }];
    case 'taste':
      return [{ field: 'taste', value: word.taste, holds: true }];
    default:
      return [];
  }
}

/** Mark facts as given so later answers prefer new ones. */
function markGiven(memory: TextMemory, source: string, value: string | undefined): void {
  if (value) remember(memory.given, `${source}:${value}`, 200);
}

/** Can this detail source be used for this word right now? */
function available(source: string, word: PoolWord, f: Finding, memory: TextMemory): boolean {
  const first = (k: string) => f.reveal[k]?.[0];
  switch (source) {
    case 'does':
      return word.does.some((d) => d !== first('does') && !memory.given.includes(`does:${d}`)) || (!first('does') && word.does.length > 0);
    case 'does2':
      return word.does.some((d) => d !== first('does') && !memory.given.includes(`does:${d}`));
    case 'sound':
      return Boolean(word.sound) && !memory.given.includes('sound:x');
    case 'touch':
      return word.touch.length > 0 && f.topic !== 'touch';
    case 'material':
      return word.madeOf.length > 0 && f.topic !== 'material';
    case 'place':
      return word.where.length > 0 && f.topic !== 'where';
    case 'place2':
      return word.where.filter((w) => w !== first('place')).length > 0;
    case 'use':
      return word.uses.some((u) => u !== 'none') && f.topic !== 'use';
    case 'color':
      return word.colors.length > 0;
    case 'shape':
      return Boolean(word.shape);
    case 'size':
      return word.size.length > 0;
    case 'taste':
      return Boolean(word.taste) && word.edible;
    case 'smell':
      return Boolean(word.smell);
    case 'lore':
      return word.lore.some((l) => !memory.given.includes(`lore:${l}`));
    case 'cls':
      return Boolean(f.reveal.other?.length);
    case 'link':
      return Boolean(f.reveal.link?.length);
    case 'related':
      return word.related.length > 0;
    case 'part':
      return word.parts.length > 0;
    default:
      return true;
  }
}

/** The core sentence for one finding. */
export function coreSentence(f: Finding, word: PoolWord, band: Band, memory: TextMemory, rand: Rand): Piece | null {
  const slots = slotsFor(word, f, band, memory, rand);
  const key = coreKey(f, word, band);
  const lines = CORE[f.topic]?.[key];
  let text = line(lines, band, slots, memory, rand, `core:${f.topic}:${key}`);
  if (!text) return null;
  if (f.topic === 'era' && f.query.mode === 'pointed' && (f.verdict === 'yes' || f.verdict === 'no')) {
    const prefix = line(VERDICT_PREFIX[f.verdict], band, slots, memory, rand, 'prefix');
    if (prefix) text = `${prefix} ${text}`;
  }
  for (const d of f.reveal.does ?? []) markGiven(memory, 'does', d);
  for (const p of f.reveal.part ?? []) markGiven(memory, 'part', p);
  for (const r of f.reveal.related ?? []) markGiven(memory, 'related', r);
  return { text, claims: f.claims };
}

/** One detail sentence that connects to the finding's topic. */
/** Places, landscapes, buildings and sky things are not alive, but life may fill them: they get their own wording. */
function lifeKey(word: PoolWord): string {
  return word.life === 'never' && ['place', 'nature', 'building', 'sky'].includes(word.kind) ? 'ground' : word.life;
}

/** Fungi, lichen and seaweed sit under kind plant in the data but must not be described as plants. */
function kindKey(word: PoolWord): string {
  if (word.kind === 'plant' && word.classes.includes('fungus')) return 'fungus';
  if (word.kind === 'plant' && word.classes.includes('seaweed')) return 'seaweed';
  return word.kind;
}

const ECHO_STOP = new Set(['would', 'could', 'with', 'that', 'this', 'from', 'have', 'been', 'they', 'there', 'their', 'what', 'when', 'where', 'which', 'your', 'about', 'into', 'than', 'then', 'them', 'only', 'also', 'more', 'most', 'some', 'like', 'just', 'very', 'does', 'will', 'never', 'other', 'every', 'thing', 'things', 'here', 'once']);

function stems(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((t) => t.length >= 4 && !ECHO_STOP.has(t))
      .map((t) => t.replace(/(ing|ed|es|s)$/, '').slice(0, 5)),
  );
}

/** True when two sentences lean on the same content word, so the second would sound like a repeat. */
export function echoes(a: string, b: string): boolean {
  const sa = stems(a);
  for (const t of stems(b)) if (sa.has(t)) return true;
  return false;
}

export function detailSentence(f: Finding, word: PoolWord, band: Band, memory: TextMemory, rand: Rand, avoid = ''): Piece | null {
  const earned = (memory.open ?? 0) >= EARN_DETAIL;
  const sources = (DETAIL_SOURCES[f.topic]?.(f, word) ?? ['does']).filter((s) => available(s, word, f, memory) && (earned || !TELLING.has(s)));
  for (const source of sources) {
    const extra: Record<string, string> = {};
    if (source === 'does') {
      const d = word.does.find((x) => x !== f.reveal.does?.[0] && !memory.given.includes(`does:${x}`)) ?? word.does.find((x) => x !== f.reveal.does?.[0]);
      if (!d) continue;
      extra.does = d;
    }
    const slots = slotsFor(word, source === 'cls' || source === 'link' || source === 'place2' ? f : { ...f, reveal: {} }, band, memory, rand, extra);
    const text = line(DETAIL[source], band, slots, memory, rand, `detail:${source}`);
    if (!text || (avoid && echoes(text, avoid))) continue;
    const claims = detailClaims(source, word, { ...f, reveal: {} }, memory);
    if (source === 'does' || source === 'does2') {
      const d = extra.does ?? slots('does2');
      if (d) {
        claims.push({ field: 'does', value: d, holds: true });
        markGiven(memory, 'does', d);
      }
    }
    if (source === 'lore') {
      const l = slots('lore');
      if (l) {
        claims.push({ field: 'lore', value: l, holds: true });
        markGiven(memory, 'lore', l);
      }
    }
    if (source === 'related') {
      const r = slots('related');
      if (r) {
        claims.push({ field: 'related', value: r, holds: true });
        markGiven(memory, 'related', r);
      }
    }
    if (source === 'sound') markGiven(memory, 'sound', 'x');
    return { text, claims };
  }
  return null;
}

/** Words that make a true detail look like it answers a "where" or "what" question. */
const LURES: Record<string, RegExp> = {
  sea: /\b(sea|ocean|ship|ships|sailor|sailors|boat|wave|waves|tide|salt|harbour|coast|island|fish)\b/i,
  sky: /\b(sky|fly|flies|cloud|air|wind|star|stars|high|tower|towers|bird|birds)\b/i,
  kitchen: /\b(kitchen|cook|food|table|supper|dinner|meal|bread|eat)\b/i,
  forest: /\b(forest|tree|trees|wood|woods|leaf|leaves)\b/i,
  freshwater: /\b(river|lake|pond|stream|water)\b/i,
  space: /\b(space|star|stars|moon|planet|astronaut|orbit)\b/i,
  farm: /\b(farm|farmer|field|fields|barn|cow|cows|sheep|harvest)\b/i,
  home: /\b(home|house|family|door|room|bed)\b/i,
  school: /\b(school|lesson|lessons|children|class|teacher)\b/i,
  music: /\b(music|song|songs|sing|sings|tune|note|notes|melody)\b/i,
};

/** A true sentence that a careless reader could take for a "yes". Only for "no"-like answers. */
export function misdirectSentence(f: Finding, word: PoolWord, band: Band, memory: TextMemory, rand: Rand): Piece | null {
  if (!['no', 'soft', 'mixed'].includes(f.verdict) && !(f.topic === 'life' && word.life !== 'alive')) return null;
  const options: { kind: keyof typeof MISDIRECT; value: string; claims: Claim[] }[] = [];
  if (f.topic === 'life' || f.topic === 'class') {
    for (const p of word.parts) if (BODYLIKE.test(p) && !textLeaks(p, word.word)) options.push({ kind: 'part', value: p, claims: [{ field: 'parts', value: p, holds: true }] });
  }
  if ((f.topic === 'life' || f.topic === 'motion') && word.sound && word.life === 'never') options.push({ kind: 'sound', value: word.sound, claims: [{ field: 'sound', value: word.sound, holds: true }] });
  if (f.topic === 'class' || f.topic === 'motion' || f.topic === 'life') {
    for (const d of word.does) if (!memory.given.includes(`does:${d}`)) options.push({ kind: 'does', value: d, claims: [{ field: 'does', value: d, holds: true }] });
  }
  const asked = [...(f.query.places ?? []), f.query.term ?? '', f.query.said ?? ''].filter(Boolean);
  for (const a of asked) {
    const lure = LURES[a] ?? (a.length > 3 ? new RegExp(`\\b${a.replace(/[^a-z ]/g, '')}`, 'i') : null);
    if (!lure) continue;
    for (const l of word.lore) if (lure.test(l) && !memory.given.includes(`lore:${l}`)) options.push({ kind: 'lore', value: l, claims: [{ field: 'lore', value: l, holds: true }] });
  }
  if (options.length === 0) return null;
  const pick = options[Math.floor(rand() * options.length)]!;
  const extra: Record<string, string> = {};
  if (pick.kind === 'part') extra.part = withArticle(pick.value);
  if (pick.kind === 'sound') extra.sound = pick.value;
  if (pick.kind === 'does') extra.does = pick.value;
  if (pick.kind === 'lore') {
    extra.lore = pick.value;
    extra.loreLower = lowerFirst(pick.value);
  }
  const slots = slotsFor(word, null, band, memory, rand, extra);
  const template = choose(MISDIRECT[pick.kind]!, (t) => `mis:${t}`, memory, rand)!;
  const text = fill(template, slots, rand);
  if (!text) return null;
  markGiven(memory, pick.kind === 'part' ? 'part' : pick.kind, pick.value);
  return { text, claims: pick.claims };
}

/** A sentence from a fixed bank, filled with word facts when it has slots. */
export function bankSentence(lines: readonly string[], key: string, word: PoolWord, memory: TextMemory, rand: Rand, extra: Record<string, string> = {}): string | null {
  const slots = slotsFor(word, null, 'veiled', memory, rand, extra);
  const options = lines.filter((l) => !memory.said.includes(l));
  const pool = options.length > 0 ? options : lines;
  for (let i = 0; i < pool.length; i++) {
    const t = choose(pool, (l) => `${key}:${l}`, memory, rand);
    if (!t) return null;
    const text = fill(t, slots, rand);
    if (text) return text;
  }
  return null;
}

/** A detail sentence of a given source, outside any question (clues, hints, fallbacks). */
export function factSentence(source: string, word: PoolWord, band: Band, memory: TextMemory, rand: Rand, reveal: Record<string, string[]> = {}): Piece | null {
  const f: Finding = { topic: 'describe', query: { topic: 'describe', mode: 'broad' }, verdict: 'info', reveal, claims: [], settled: false };
  if (!available(source, word, f, memory)) return null;
  const extra: Record<string, string> = {};
  if (source === 'does') {
    const d = word.does.find((x) => !memory.given.includes(`does:${x}`)) ?? word.does[0];
    if (!d) return null;
    extra.does = d;
  }
  const slots = slotsFor(word, f, band, memory, rand, extra);
  const text = line(DETAIL[source], band, slots, memory, rand, `detail:${source}`);
  if (!text) return null;
  const claims = detailClaims(source, word, f, memory);
  if (source === 'does' && extra.does) {
    claims.push({ field: 'does', value: extra.does, holds: true });
    markGiven(memory, 'does', extra.does);
  }
  if (source === 'lore') {
    const l = slots('lore');
    if (l) {
      claims.push({ field: 'lore', value: l, holds: true });
      markGiven(memory, 'lore', l);
    }
  }
  if (source === 'kenning') {
    const k = slots('kenning');
    if (k) {
      claims.push({ field: 'kennings', value: k, holds: true });
      markGiven(memory, 'kenning', k);
    }
  }
  return { text, claims };
}

/** Count sentences: full stops, question and exclamation marks followed by a space or the end. */
export function sentenceCount(text: string): number {
  return text.split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter((s) => s.trim().length > 0).length;
}

/** Remember the sentences of a reply so later replies do not echo them. */
export function rememberSaid(memory: TextMemory, text: string): void {
  for (const s of text.split(/(?<=[.!?])\s+/)) remember(memory.said, s.trim(), MEMORY_SAID);
}
