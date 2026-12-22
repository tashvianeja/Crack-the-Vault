/**
 * Rules every pool word must pass. Shared by tests/unit/deduce.test.ts and
 * scripts/pool/check.ts (which the grow script and the tagging runs use).
 * Plain module: no server-only, no data imports.
 */
import {
  CLASSES,
  COLORS,
  ERAS,
  KINDS,
  LIFE,
  MATERIALS,
  MOTIONS,
  ORIGINS,
  PLACES,
  SIZES,
  STATES,
  TOUCH,
  USES,
  type PoolWord,
} from './schema';

const sets = {
  kind: new Set<string>(KINDS),
  classes: new Set<string>(CLASSES),
  life: new Set<string>(LIFE),
  origin: new Set<string>(ORIGINS),
  state: new Set<string>(STATES),
  size: new Set<string>(SIZES),
  where: new Set<string>(PLACES),
  madeOf: new Set<string>(MATERIALS),
  uses: new Set<string>(USES),
  touch: new Set<string>(TOUCH),
  colors: new Set<string>(COLORS),
  motion: new Set<string>(MOTIONS),
  era: new Set<string>(ERAS),
};

/** True when a token gives the word away: the word itself, a form of it, or a compound built on it. */
/** Short everyday words that may begin a password without giving it away ("the" in "theatre"). */
const PREFIX_OK = new Set(['the', 'not', 'and', 'for', 'but', 'can', 'out', 'off', 'any', 'all', 'our', 'you', 'his', 'her', 'its', 'who', 'how', 'one', 'two', 'ten', 'are', 'was', 'has', 'had', 'now', 'new', 'old', 'way', 'day', 'see', 'use', 'end', 'own', 'too', 'far', 'man', 'men', 'yes', 'nor', 'may', 'get', 'put', 'set', 'let', 'top', 'saw', 'per', 'via', 'from', 'with', 'what', 'when', 'some', 'over', 'under', 'more', 'most', 'each', 'into', 'once', 'than', 'that', 'this', 'there', 'where', 'here', 'every', 'never', 'other', 'will', 'just', 'also', 'only', 'very']);

export function tokenLeaks(token: string, word: string): boolean {
  const t = token.toLowerCase();
  const w = word.toLowerCase();
  if (t === w) return true;
  if (t.startsWith(w)) return true;
  if (w.length >= 4 && t.includes(w)) return true;
  // the first half of a compound: "soy" in soybean, "lyre" in lyrebird
  if (t.length >= 3 && w.length > t.length && w.startsWith(t) && t.length * 3 >= w.length && !PREFIX_OK.has(t)) return true;
  if (w.length >= 6 && t.length >= 5 && t.startsWith(w.slice(0, 5))) return true;
  // drop a final e or y before endings: "dance" / "dancing", "pony" / "ponies"
  if (w.length >= 4 && /[ey]$/.test(w) && t.startsWith(w.slice(0, -1)) && t.length > w.length - 1) return true;
  return false;
}

export function textLeaks(text: string, word: string): boolean {
  return (text.toLowerCase().match(/[a-z]+/g) ?? []).some((t) => tokenLeaks(t, word));
}

/** Every piece of text in an entry that a guard might repeat. */
export function textFields(e: PoolWord): string[] {
  return [...e.does, e.sound, e.shape, e.smell, e.taste, ...e.parts, ...e.related, e.opposite, ...e.lore, ...e.kennings, ...e.rhymes];
}

function isStringList(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/** Problems with one entry, as readable lines. Empty when it passes. */
export function checkEntry(e: PoolWord): string[] {
  const out: string[] = [];
  const bad = (msg: string) => out.push(`${e?.word ?? '?'}: ${msg}`);
  if (!e || typeof e !== 'object') return ['not an object'];
  if (typeof e.word !== 'string' || !/^[a-z]{3,12}$/.test(e.word)) bad('word must be 3 to 12 lowercase letters');
  if (![1, 2, 3, 4, 5].includes(e.tier)) bad('tier must be 1 to 5');
  for (const key of ['kind', 'life', 'origin', 'state', 'motion', 'era'] as const) {
    if (!sets[key].has(e[key] as string)) bad(`${key} "${String(e[key])}" is not in the list`);
  }
  for (const key of ['classes', 'size', 'where', 'madeOf', 'uses', 'touch', 'colors'] as const) {
    const list = e[key] as unknown;
    if (!isStringList(list)) {
      bad(`${key} must be a list`);
      continue;
    }
    for (const v of list) if (!sets[key].has(v)) bad(`${key} has "${v}", which is not in the list`);
    if (new Set(list).size !== list.length) bad(`${key} has repeats`);
  }
  for (const key of ['does', 'parts', 'related', 'lore', 'kennings', 'rhymes'] as const) {
    if (!isStringList(e[key])) bad(`${key} must be a list of strings`);
  }
  for (const key of ['sound', 'shape', 'smell', 'taste', 'opposite'] as const) {
    if (typeof e[key] !== 'string') bad(`${key} must be a string ("" when empty)`);
  }
  if (typeof e.power !== 'boolean') bad('power must be true or false');
  if (typeof e.edible !== 'boolean') bad('edible must be true or false');
  if (!Number.isInteger(e.syllables) || e.syllables < 1 || e.syllables > 6) bad('syllables must be 1 to 6');
  if (out.length > 0) return out;

  if (e.classes.length === 0) bad('needs at least one class');
  if (e.where.length === 0) bad('needs at least one place');
  if (e.uses.length === 0) bad('needs at least one use ("none" if it has none)');
  if (e.does.length < 2 || e.does.length > 5) bad('does needs 2 to 5 phrases');
  if (e.related.length < 5 || e.related.length > 10) bad('related needs 5 to 10 words');
  if (e.lore.length < 2 || e.lore.length > 4) bad('lore needs 2 to 4 facts');
  if (e.kennings.length < 2 || e.kennings.length > 3) bad('kennings needs 2 or 3');
  if (e.state === 'abstract') {
    if (e.size.length > 0) bad('abstract things have no size');
    if (e.madeOf.length > 0) bad('abstract things are made of nothing');
    if (e.touch.length > 0) bad('abstract things cannot be touched');
    if (e.life !== 'never') bad('abstract things are not alive');
  } else if (e.state === 'solid' && e.size.length === 0 && e.kind !== 'place' && e.kind !== 'nature') {
    bad('solid things need a size');
  }
  if (e.life === 'alive' && e.motion !== 'lives' && e.kind === 'animal') bad('animals move as living things');
  if (e.kind === 'animal' && !e.classes.includes('animal')) bad('animals need the animal class');
  if (e.kind === 'plant' && !e.classes.includes('plant') && !e.classes.includes('fungus') && !e.classes.includes('seaweed')) bad('plants need the plant class');
  if (e.edible === false && (e.kind === 'food' || e.kind === 'drink')) bad('food and drink are edible');
  if (e.taste && !e.edible) bad('only edible things have a taste');
  if (e.uses.includes('none') && e.uses.length > 1) bad('"none" cannot sit with other uses');
  for (const r of e.rhymes) if (!/^[a-z]+$/.test(r)) bad(`rhyme "${r}" must be one plain word`);
  for (const text of textFields(e)) {
    if (textLeaks(text, e.word)) bad(`"${text}" gives the word away`);
    if (/[—–]/.test(text)) bad(`"${text}" has a dash`);
    if (/\bits spelling\b|\bits name (begins|starts|ends|sounds|rhymes|has)\b|\bsilent [a-z]\b|\bsounds (just |exactly )like\b|\b(rhymes|starts|begins|ends) with the letter\b/i.test(text) || new RegExp(`\\bletter ${e.word[0]!.toUpperCase()}\\b`).test(text)) {
      bad(`"${text}" talks about how the word is written or spoken`);
    }
  }
  return out;
}
