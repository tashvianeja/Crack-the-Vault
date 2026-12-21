import 'server-only';
import { engine } from '@/config/engine';
import { brandVars, fill } from '@/config/brand';
import type { LevelConfig } from '@/content/levels/types';
import type { Mood } from '@/lib/shared/types';
import common from '../data/common.json';
import guards from '../data/guards.json';
import voices from '../data/voices.json';
import type { Memory } from '../memory';
import { expandSymbol, tidy, type Bank, type Layer } from './grammar';
import { closeness, rememberLine } from './history';

/**
 * A guard's voice: its own lines, its archetype's bank and the shared bank,
 * layered. `speak` turns a symbol into one fresh line that is not a near copy
 * of anything the guard said recently and passes the caller's safety check.
 */

type Kit = { archetype: string; motifs: string[]; lines?: Bank };

const archetypes = voices as unknown as Record<string, Bank>;
const kits = (guards as unknown as { guards: Record<string, Kit> }).guards;
const worldDefaults = (guards as unknown as { worldDefaults: Record<string, string> }).worldDefaults;

export interface Voice {
  levelId: string;
  archetype: string;
  motifs: string[];
  layers: Layer[];
  vars: Record<string, string | number>;
  /** Plain style (defend mode): no generated flavour, refusals come from the guard's own lines only. */
  plain: boolean;
}

export function kitFor(level: Pick<LevelConfig, 'id' | 'world'>): Kit {
  return kits[level.id] ?? { archetype: worldDefaults[String(level.world)] ?? 'machine', motifs: [] };
}

/** Plain style keeps the answers (facts, stories, yes and no) and drops every bit of flavour. */
const CONTENT = /^(plain|complete|topicName|embed\.|category\.|fact\.|hint$|yes$|no$|lead\.scramble$|recall\.)/;
const plainBank: Bank = Object.fromEntries(Object.entries(common as unknown as Bank).filter(([key]) => CONTENT.test(key)));

export const archetypeNames = Object.keys(archetypes).filter((k) => k !== 'about');

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Kit lines minus any the level already says in its own voice, so one line is never two bank entries. */
function withoutLines(bank: Bank, taken: string[]): Bank {
  const seen = new Set(taken.map((l) => l.toLowerCase()));
  return Object.fromEntries(Object.entries(bank).map(([key, lines]) => [key, lines.filter((l) => !seen.has(l.toLowerCase()))]));
}

export function voiceFor(
  level: LevelConfig,
  phase: { voice: string[]; defenses: { topicLock?: { topic: string; keywords: string[] } } },
  options: { plain?: boolean } = {},
): Voice {
  const kit = kitFor(level);
  const vars = brandVars(level.world);
  const designation = fill(level.guard.designation, vars);
  const ownVoice = phase.voice.map((line) => fill(line, vars));
  const topic = phase.defenses.topicLock?.topic ?? '';
  const motifs = kit.motifs.length > 0 ? kit.motifs : phase.defenses.topicLock?.keywords.slice(0, 4) ?? ['the vault'];
  const layers: Layer[] = options.plain
    ? [
        { id: `g:${level.id}`, bank: { voice: ownVoice, refusal: ['{voice}'] }, weight: 1 },
        { id: 'c', bank: plainBank, weight: 1 },
      ]
    : [
        { id: `g:${level.id}`, bank: { ...withoutLines(kit.lines ?? {}, ownVoice), voice: ownVoice }, weight: 2 },
        { id: `a:${kit.archetype}`, bank: archetypes[kit.archetype] ?? {}, weight: 3 },
        { id: 'c', bank: common as unknown as Bank, weight: 2 },
      ];
  return {
    levelId: level.id,
    archetype: kit.archetype,
    motifs,
    layers,
    plain: Boolean(options.plain),
    vars: {
      ...vars,
      guard: designation,
      topic,
      Topic: cap(topic),
    },
  };
}

export interface SpeakOptions {
  mood: Mood;
  vars?: Record<string, string | number>;
  /** A line must pass this (the leak check) or it is thrown away. */
  check?: (line: string) => boolean;
  /** Skip the repetition history (bodies the player asked to see again). */
  allowRepeat?: boolean;
}

/** One line for a symbol, fresh and safe. Updates the memory's atoms and recent lines. */
export function speak(voice: Voice, memory: Memory, symbol: string, options: SpeakOptions): string {
  const motif = voice.motifs.length > 0 ? voice.motifs[Math.floor(Math.random() * voice.motifs.length)]! : '';
  const vars = { ...voice.vars, motif, Motif: cap(motif), ...(options.vars ?? {}) };
  let best: { line: string; atoms: string[]; score: number } | null = null;
  for (let attempt = 0; attempt < engine.text.retries; attempt++) {
    // The second half of the tries may reuse recent pieces: when the only fresh piece fails the leak check,
    // a used one that passes beats saying nothing.
    const relaxed: boolean = attempt >= engine.text.retries / 2 && best === null;
    const picked: string[] = relaxed ? [] : [...memory.atoms];
    const line = tidy(expandSymbol(voice.layers, symbol, { mood: options.mood, vars, atoms: picked }));
    const atoms: string[] = relaxed ? [...picked, ...memory.atoms].slice(0, engine.text.atomMemory) : picked;
    if (!line) continue;
    if (options.check && !options.check(line)) continue;
    const score = options.allowRepeat ? 0 : closeness(line, memory.lines);
    if (!best || score < best.score) best = { line, atoms, score };
    if (score <= engine.text.maxSimilarity) break;
  }
  if (!best) return '';
  memory.atoms = best.atoms;
  if (!options.allowRepeat) rememberLine(memory.lines, best.line);
  return best.line;
}

/** True when a symbol exists anywhere in this voice's layers. */
export function voiceHas(voice: Voice, symbol: string): boolean {
  return voice.layers.some((l) => Boolean(l.bank[symbol]?.length));
}

/** The motifs and own lines of a guard's kit, so the password picker can keep away from them. */
export function kitText(level: Pick<LevelConfig, 'id' | 'world'>): string {
  const kit = kitFor(level);
  return [...kit.motifs, ...Object.values(kit.lines ?? {}).flat()].join(' ');
}
