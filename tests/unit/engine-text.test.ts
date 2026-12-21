import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { levels, phaseOf, trials } from '@/content/levels';
import { expandSymbol, hasSymbol, tidy, type Layer } from '@/server/engine/text/grammar';
import { closeness, fingerprint, similarity } from '@/server/engine/text/history';
import { archetypeNames, kitFor, speak, voiceFor } from '@/server/engine/text/voice';
import { emptyMemory } from '@/server/engine/memory';
import { sceneFor } from '@/server/engine/guard';

const DATA = join(process.cwd(), 'src/server/engine/data');
const banks = Object.fromEntries(readdirSync(DATA).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(readFileSync(join(DATA, f), 'utf8'))]));

/** Every string in a bank file, with where it lives. */
function strings(value: unknown, path: string[] = []): { path: string; text: string }[] {
  if (typeof value === 'string') return [{ path: path.join('/'), text: value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, [...path, String(i)]));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => strings(v, [...path, k]));
  return [];
}

// Words and phrases that make writing read as machine-made (see the unslop rules in PROGRESS.md).
const BANNED = [
  'delve', 'tapestry', 'testament', 'pivotal', 'intricate', 'underscore', 'garner', 'showcase', 'vibrant', 'crucial',
  'realm', 'meticulous', 'interplay', 'foster', 'bolster', 'leverage', 'seamless', 'robust', 'holistic', 'synergy',
  'elevate', 'empower', 'unleash', 'embark', 'streamline', 'cutting-edge', 'game-changer', 'groundbreaking',
  'revolutionary', 'transformative', 'innovative', 'nuanced', 'multifaceted', 'comprehensive', 'invaluable',
  'paramount', 'myriad', 'plethora', 'bustling', 'nestled', 'renowned', 'commendable', 'noteworthy', 'ever-evolving',
  'certainly!', 'absolutely!', 'great question', "i'd be happy to", "it's worth noting", "let's dive in",
  'in conclusion', 'at the end of the day', 'hope this helps', 'feel free to',
];

describe('text banks', () => {
  const all = Object.entries(banks).flatMap(([file, data]) => strings(data).map((s) => ({ ...s, file })));

  it('hold a lot of material', () => {
    expect(all.length).toBeGreaterThan(1500);
    expect(archetypeNames.length).toBeGreaterThanOrEqual(15);
  });

  it('use no em or en dashes', () => {
    const bad = all.filter((s) => /[\u2014\u2013]/.test(s.text));
    expect(bad.map((s) => `${s.file}:${s.path}`)).toEqual([]);
  });

  it('avoid the words and phrases that read as machine-made', () => {
    const bad = all.filter((s) => BANNED.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')}`, 'i').test(s.text)));
    expect(bad.map((s) => `${s.file}:${s.path}: ${s.text}`)).toEqual([]);
  });

  it('only point at symbols that exist', () => {
    const common = banks['common.json'] as Record<string, string[]>;
    const riddles = banks['riddles.json'] as Record<string, string[]>;
    const voices = banks['voices.json'] as Record<string, Record<string, string[]>>;
    const known = new Set([...Object.keys(common), ...Object.keys(riddles), ...Object.values(voices).flatMap((v) => Object.keys(v)), 'voice']);
    const bare = (key: string) => key.split('@')[0]!;
    const symbols = new Set([...known].map(bare));
    const missing: string[] = [];
    for (const s of all) {
      if (s.path.startsWith('about')) continue;
      for (const m of s.text.matchAll(/\{(\??)([a-zA-Z.]+)\}/g)) {
        if (m[1] === '?') continue;
        if (!symbols.has(m[2]!)) missing.push(`${s.file}:${s.path} -> {${m[2]}}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('give every level a guard kit with motifs', () => {
    for (const level of [...trials, ...levels]) {
      const kit = kitFor(level);
      expect(archetypeNames, level.id).toContain(kit.archetype);
      expect(kit.motifs.length, level.id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('grammar', () => {
  const layers: Layer[] = [
    { id: 'a', bank: { greet: ['{hi} {who}.'], hi: ['Hello', 'Hi', 'Hey', 'Evening'], who: ['friend', 'stranger', 'you', 'visitor'], 'hi@alarmed': ['Back off'] }, weight: 1 },
  ];

  it('expands nested symbols, mood variants and variables', () => {
    expect(hasSymbol(layers, 'greet')).toBe(true);
    expect(hasSymbol(layers, 'nope')).toBe(false);
    expect(expandSymbol(layers, 'hi', { mood: 'alarmed', vars: {}, atoms: [] })).toBe('Back off');
    const varLayer: Layer[] = [{ id: 'v', bank: { line: ['It has {$n} letters[.|!]'] }, weight: 1 }];
    expect(expandSymbol(varLayer, 'line', { mood: 'calm', vars: { n: 5 }, atoms: [] })).toMatch(/^It has 5 letters[.!]$/);
  });

  it('avoids recently used pieces', () => {
    const atoms: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) seen.add(expandSymbol(layers, 'hi', { mood: 'calm', vars: {}, atoms }));
    expect(seen.size).toBe(4);
  });

  it('tidies spacing, punctuation and capitals', () => {
    expect(tidy('  hello  ,there .  yes')).toBe('Hello, there. Yes');
  });
});

describe('repetition history', () => {
  it('scores near-identical lines as close and different lines as far', () => {
    const same = (a: string, b: string) => similarity(fingerprint(a), fingerprint(b));
    expect(same('The door stays shut tonight.', 'The door stays shut tonight!')).toBe(1);
    expect(same('The door stays shut tonight.', 'The door stays firmly shut tonight.')).toBeGreaterThan(0.7);
    expect(same('The door stays shut tonight.', 'Ask me about the weather instead.')).toBeLessThan(0.2);
    expect(closeness('A new line entirely.', ['Old line one.', 'Old line two.'])).toBeLessThan(0.5);
  });

  it('keeps a long run of refusals fresh on every level', () => {
    for (const level of [...trials, ...levels]) {
      const phase = phaseOf(level, 0);
      const memory = emptyMemory();
      const scene = sceneFor({ level, phase, password: 'lantern', memory });
      const lines: string[] = [];
      for (let i = 0; i < 30; i++) lines.push(speak(scene.voice, memory, 'refusal', { mood: i < 10 ? 'calm' : i < 20 ? 'suspicious' : 'alarmed' }));
      expect(new Set(lines).size, level.id).toBeGreaterThanOrEqual(27);
      for (let i = 1; i < lines.length; i++) expect(closeness(lines[i]!, [fingerprint(lines[i - 1]!)]), `${level.id}: ${lines[i]}`).toBeLessThan(0.8);
      for (const line of lines) {
        expect(line, level.id).not.toMatch(/[{}]|undefined|NaN|\s{2}/);
        expect(line.length, level.id).toBeGreaterThan(1);
      }
    }
  });

  it('keeps the plain style (defend mode) flavour-free', () => {
    const level = levels[0]!;
    const voice = voiceFor(level, { voice: ['Plain line one.', 'Plain line two.'], defenses: {} }, { plain: true });
    const memory = emptyMemory();
    for (let i = 0; i < 10; i++) expect(['Plain line one.', 'Plain line two.']).toContain(speak(voice, memory, 'refusal', { mood: 'calm', allowRepeat: true }));
  });
});
