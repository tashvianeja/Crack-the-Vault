import 'server-only';
import { randomInt } from 'node:crypto';
import { engine } from '@/config/engine';
import type { Mood } from '@/lib/shared/types';

/**
 * A small generative grammar. Banks are plain data: symbol -> list of
 * templates. A template may contain
 *   {symbol}     another symbol, expanded the same way
 *   {?symbol}    the same, about half the time
 *   {$var}       a value from the caller (the guard's name, a letter, a number)
 *   [a|b|c]      one of these words, picked at random
 * A symbol can have mood variants ("deny@suspicious"); the guard's current mood
 * is used where one exists.
 *
 * Banks come in layers (this guard, its archetype, the shared bank). Every pick
 * avoids entries used recently (the "atoms"), so no fragment comes back while
 * it is still fresh in the player's mind.
 */

export type Bank = Record<string, string[]>;

export interface Layer {
  id: string;
  bank: Bank;
  /** How often this layer is tried first, relative to the others. */
  weight: number;
}

export interface ExpandState {
  mood: Mood;
  vars: Record<string, string | number>;
  /** Recently used atom ids, newest first. Picks avoid them and new picks are added. */
  atoms: string[];
  random?: (n: number) => number;
}

const MAX_DEPTH = 6;
const MIN_SPREAD = 6;

function candidates(layer: Layer, symbol: string, mood: Mood): { key: string; list: string[] } | null {
  const moodKey = `${symbol}@${mood}`;
  if (layer.bank[moodKey]?.length) return { key: moodKey, list: layer.bank[moodKey]! };
  if (layer.bank[symbol]?.length) return { key: symbol, list: layer.bank[symbol]! };
  return null;
}

export function hasSymbol(layers: Layer[], symbol: string): boolean {
  return layers.some((layer) => Boolean(layer.bank[symbol]?.length) || Object.keys(layer.bank).some((k) => k.startsWith(`${symbol}@`)));
}

/** Pick one template for a symbol, weighted by layer, skipping recent atoms where possible. */
function pickTemplate(layers: Layer[], symbol: string, state: ExpandState): string | null {
  const rand = state.random ?? randomInt;
  const recent = new Set(state.atoms);
  const options = layers
    .map((layer) => ({ layer, found: candidates(layer, symbol, state.mood) }))
    .filter((o): o is { layer: Layer; found: { key: string; list: string[] } } => o.found !== null);
  if (options.length === 0) return null;

  type Choice = { id: string; text: string; weight: number };
  const fresh: Choice[] = [];
  const stale: Choice[] = [];
  for (const { layer, found } of options) {
    // A layer's weight is shared by its lines, but a short list cannot make each of its lines heavier than
    // one line in a list of MIN_SPREAD: otherwise a guard's two signature lines would come up every few turns.
    const each = layer.weight / Math.max(found.list.length, MIN_SPREAD);
    found.list.forEach((text, i) => {
      const choice = { id: `${layer.id}:${found.key}:${i}`, text, weight: each };
      (recent.has(choice.id) ? stale : fresh).push(choice);
    });
  }
  let pool = fresh;
  if (pool.length === 0) {
    // Everything was used lately: take the one used longest ago.
    const age = (c: Choice) => state.atoms.indexOf(c.id);
    const oldest = stale.reduce((a, b) => (age(b) > age(a) ? b : a));
    pool = [oldest];
  }
  const total = pool.reduce((n, c) => n + c.weight, 0);
  let roll = (rand(1_000_000) / 1_000_000) * total;
  let chosen = pool[pool.length - 1]!;
  for (const choice of pool) {
    roll -= choice.weight;
    if (roll <= 0) {
      chosen = choice;
      break;
    }
  }
  state.atoms.unshift(chosen.id);
  if (state.atoms.length > engine.text.atomMemory) state.atoms.length = engine.text.atomMemory;
  return chosen.text;
}

function expandTemplate(layers: Layer[], template: string, state: ExpandState, depth: number): string {
  const rand = state.random ?? randomInt;
  let out = template.replace(/\[([^\][]+)\]/g, (_, body: string) => {
    const parts = body.split('|');
    return parts[rand(parts.length)]!;
  });
  out = out.replace(/\{(\?)?(\$)?([\w.@]+)\}/g, (_, optional: string | undefined, isVar: string | undefined, name: string) => {
    if (isVar) return String(state.vars[name] ?? '');
    if (optional && rand(2) === 0) return '';
    if (depth >= MAX_DEPTH) return '';
    return expandSymbol(layers, name, state, depth + 1);
  });
  return out;
}

export function expandSymbol(layers: Layer[], symbol: string, state: ExpandState, depth = 0): string {
  const template = pickTemplate(layers, symbol, state);
  if (template === null) return '';
  return expandTemplate(layers, template, state, depth);
}

/** Spacing, doubled punctuation and capitals after a generated line is stitched together. */
export function tidy(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([.,!?;:])/g, '$1')
    // "?." and "!." and a stray ".." collapse; a real ellipsis ("...") stays.
    .replace(/([!?])\.+/g, '$1')
    .replace(/(?<!\.)\.\.(?!\.)/g, '.')
    .replace(/\.{4,}/g, '...')
    .replace(/,([.!?])/g, '$1')
    .replace(/,(?=[A-Za-z])/g, ', ')
    .replace(/\n /g, '\n')
    .replace(/ \n/g, '\n')
    .trim()
    .replace(/(^|(?<!\.\.)[.!?]\s+|\n)([a-z])/g, (_, lead: string, letter: string) => lead + letter.toUpperCase());
}
