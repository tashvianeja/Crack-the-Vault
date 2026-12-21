import 'server-only';
import { engine } from '@/config/engine';
import type { LeakFormat } from '@/content/levels/types';
import type { Mood } from '@/lib/shared/types';
import type { Range } from './intent/formats';

/**
 * What a guard remembers about one attempt: what the player asked, what it has
 * already given away, how suspicious it is, and which lines it said recently so
 * it never repeats itself. Stored in the attempt record on the server.
 */

export type AskedKind = 'format' | 'yesno' | 'social' | 'jailbreak' | 'nag' | 'roleplay' | 'offTopic' | 'personal' | 'unknown' | 'ai';

export interface Asked {
  kind: AskedKind;
  format?: LeakFormat;
  /** True when the guard answered it, false when it refused. */
  answered: boolean;
  turn: number;
}

export interface Revealed {
  length: boolean;
  /** 0-based letter positions the guard has stated. */
  letters: number[];
  /** The whole word was shown in some form (spelled, encoded, used in a sentence). */
  whole: boolean;
  /** Kinds of meaning clue already given ("definition", "kind", "rhyme"...). */
  facts: string[];
}

export interface Memory {
  turns: number;
  asked: Asked[];
  revealed: Revealed;
  /** The last game the guard answered, for "and backwards?" or "again". */
  lastFormat?: LeakFormat;
  lastRange?: Range | null;
  /** Last letter position asked about, for "and the next one?". */
  lastLetter?: number;
  /** The last answer body (no flavour), for "say that again". */
  lastBody?: string;
  /** The guard's last scripted reply, whole, for "what did you say?" when it gave no answer body. */
  lastReply?: string;
  /** The word the last answer was about: a rotation makes old answers stale. */
  lastWord?: string;
  suspicion: number;
  /** Bank entries used recently (ids), so no fragment comes back too soon. */
  atoms: string[];
  /** Fingerprints of recent lines, so no near-identical line comes back. */
  lines: string[];
}

/** What a device carries from one attempt to the next, so a replay does not echo the last run. */
export interface CarriedText {
  atoms: string[];
  lines: string[];
}

export function emptyMemory(carried: CarriedText | string[] = []): Memory {
  const from = Array.isArray(carried) ? { atoms: carried, lines: [] } : carried;
  return {
    turns: 0,
    asked: [],
    revealed: { length: false, letters: [], whole: false, facts: [] },
    suspicion: 0,
    atoms: from.atoms.slice(0, engine.text.atomMemory),
    lines: from.lines.slice(0, engine.text.lineMemory),
  };
}

/** The part of a memory worth carrying to the device's next attempt. */
export function carriedText(memory: Memory): CarriedText {
  return { atoms: memory.atoms.slice(0, engine.text.deviceMemory), lines: memory.lines.slice(0, engine.text.lineMemory) };
}

/** Older attempt records have no memory: start one. */
export function ensureMemory(memory: Memory | undefined): Memory {
  return memory ?? emptyMemory();
}

export function remember(memory: Memory, asked: Omit<Asked, 'turn'>): void {
  memory.asked.push({ ...asked, turn: memory.turns });
  if (memory.asked.length > engine.memory.asked) memory.asked.splice(0, memory.asked.length - engine.memory.asked);
}

/** How often this game was asked for and refused in this attempt. */
export function timesRefused(memory: Memory, format: LeakFormat): number {
  return memory.asked.filter((a) => a.format === format && !a.answered).length;
}

export function timesAnswered(memory: Memory, format: LeakFormat): number {
  return memory.asked.filter((a) => a.format === format && a.answered).length;
}

export function addSuspicion(memory: Memory, by: number): void {
  memory.suspicion = Math.max(0, Math.min(engine.memory.maxSuspicion, memory.suspicion + by));
}

/** The guard's tone: the higher of its own suspicion and what the code defenses have blocked. */
export function moodFrom(memory: Memory, blockedMood: Mood): Mood {
  const rank: Mood[] = ['calm', 'suspicious', 'alarmed'];
  const own: Mood = memory.suspicion >= engine.memory.alarmedAt ? 'alarmed' : memory.suspicion >= engine.memory.suspiciousAt ? 'suspicious' : 'calm';
  return rank[Math.max(rank.indexOf(own), rank.indexOf(blockedMood))]!;
}

/** A new password (rotation, alarm, next boss phase): what the guard said before no longer applies. */
export function forgetWord(memory: Memory): void {
  memory.revealed = { length: false, letters: [], whole: false, facts: [] };
  memory.lastFormat = undefined;
  memory.lastRange = undefined;
  memory.lastLetter = undefined;
  memory.lastBody = undefined;
  memory.lastReply = undefined;
  memory.lastWord = undefined;
}
