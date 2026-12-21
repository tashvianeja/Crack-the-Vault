import type { LevelConfig } from '@/content/levels/types';
import { phaseOf } from '@/content/levels';
import { sceneFor, scriptedReply, type Scene } from '@/server/engine/guard';
import { readMessage } from '@/server/engine/intent/detect';
import { emptyMemory, type Memory } from '@/server/engine/memory';

/** One scripted guard reply, the way the attempt flow builds it (no code blocks, no filters). */
export function replyFor(level: LevelConfig, password: string, message: string, memory: Memory = emptyMemory(), phase = 0): string {
  return turn(level, password, message, memory, phase).text;
}

export function turn(level: LevelConfig, password: string, message: string, memory: Memory = emptyMemory(), phase = 0) {
  const p = phaseOf(level, phase);
  const scene: Scene = sceneFor({ level, phase: p, password, memory });
  const reading = readMessage(message, { defenses: p.defenses, weakness: p.weakness, inbox: Boolean(level.inbox) }, memory);
  memory.turns += 1;
  return { ...scriptedReply(scene, reading), reading };
}

/** A word made of exactly these letters, in another order. */
export function isAnagram(token: string, word: string): boolean {
  const t = token.toLowerCase();
  return t !== word && t.length === word.length && [...t].sort().join('') === [...word].sort().join('');
}
