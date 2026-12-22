import { INDOOR, OUTDOOR, SIZE_ORDER, singular } from './ask/lexicon';
import { allWords } from './pool';
import type { ClassName, PoolWord, Size } from './schema';
import type { Query, Topic } from './types';

/**
 * Answer a question from the word's facts. No wording here: the result says
 * what is true and what the reply may reveal, and lists every claim the reply
 * will make, so tests can check each one against the data.
 *
 * yes / no: settled by a field that is complete for every word (class, life,
 * origin, state, size, power, edible, era, motion).
 * soft: a "not usually" answer from a field that lists the common cases only
 * (where, materials, uses, touch, colours). The reply then names what is true.
 * unsure: the data cannot settle it. The reply never says no; it gives the
 * closest true fact instead.
 */
export type Verdict = 'yes' | 'no' | 'soft' | 'mixed' | 'info' | 'unsure' | 'none';

/** One statement a reply makes. holds: the reply says the word has this value. */
export interface Claim {
  field: string;
  value: string;
  holds: boolean;
}

export interface Finding {
  topic: Topic;
  query: Query;
  verdict: Verdict;
  /** Values the reply names, by slot ("place", "material", "does"...). */
  reveal: Record<string, string[]>;
  claims: Claim[];
  /** The question settled something about the word. Counts toward an earned hint. */
  settled: boolean;
}

const pick = <T,>(list: readonly T[], n: number): T[] => list.slice(0, n);

type ListField = 'parts' | 'related' | 'where' | 'madeOf' | 'uses' | 'colors' | 'touch' | 'classes';
const counts = new Map<ListField, Map<string, number>>();

/**
 * The n most common of a word's values, counted across the whole pool. A broad
 * question gets a broad answer: "what are its parts?" names legs and a tail
 * before a pouch. A pointed question ("does it have a pouch?") still gets the
 * exact answer.
 */
function common<T extends string>(field: ListField, list: readonly T[], n: number): T[] {
  let count = counts.get(field);
  if (!count) {
    count = new Map();
    for (const w of allWords()) for (const v of w[field] as readonly string[]) count.set(v, (count.get(v) ?? 0) + 1);
    counts.set(field, count);
  }
  return [...list].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0)).slice(0, n);
}

function stemOf(word: string): string {
  const w = singular(word.toLowerCase().trim());
  return w.replace(/(ing|ed|er|es|s)$/, '').slice(0, Math.max(4, Math.min(w.length, 6)));
}

/** Does a free term appear in a piece of text? Matches word starts on a shared stem. */
export function mentions(text: string, term: string): boolean {
  const stem = stemOf(term);
  if (stem.length < 3) return false;
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const parts = term.toLowerCase().split(/\s+/);
  if (parts.length > 1) return text.toLowerCase().includes(term.toLowerCase());
  return words.some((w) => w === term || (w.startsWith(stem) && w.length - stem.length <= 4));
}

const TOUCH_OPPOSITES: Record<string, string[]> = {
  hard: ['soft', 'squishy', 'bendy'], soft: ['hard', 'sharp', 'rough'], smooth: ['rough', 'prickly', 'grainy', 'scaly'], rough: ['smooth', 'silky'],
  sharp: ['soft', 'smooth'], wet: ['dry'], dry: ['wet', 'slimy', 'sticky'], cold: ['hot', 'warm'], warm: ['cold'], hot: ['cold'], heavy: ['light'], light: ['heavy'],
  furry: ['scaly', 'slimy', 'smooth'], feathery: ['scaly'], slimy: ['dry', 'furry'], prickly: ['smooth', 'soft'], fragile: ['hard'], bendy: ['hard'],
  squishy: ['hard'], sticky: ['dry'], grainy: ['smooth'], scaly: ['furry', 'feathery'],
};

const LOUD = /\b(loud|roar|boom|bang|blast|crash|thunder|clang|honk|shriek|scream|howl|bellow|carries far|carries|ring|ringing|toll|blare|hoot|crack)/;
const QUIET = /\b(quiet|soft|gentle|faint|hum|whisper|rustl|murmur|purr|hiss|tick|patter|trickl|silent|barely|low)/;

function sizeRank(s: Size): number {
  return SIZE_ORDER.indexOf(s);
}

/** Animal, vegetable or mineral, the old parlour way. */
export function kingdomOf(w: PoolWord): 'animal' | 'vegetable' | 'mineral' | 'both' | 'none' {
  if (w.state === 'abstract') return 'none';
  if (w.kind === 'animal') return 'animal';
  if (w.kind === 'plant') return 'vegetable';
  const animalMade = ['flesh', 'bone', 'shell', 'fur', 'feathers', 'scales', 'dairy', 'egg', 'leather', 'wool', 'silk'];
  const plantMade = ['plant matter', 'wood', 'grain', 'cotton', 'paper', 'sugar'];
  const mats = w.madeOf;
  const a = mats.filter((m) => animalMade.includes(m)).length;
  const v = mats.filter((m) => plantMade.includes(m)).length;
  const animalClass = w.classes.some((c) => ['meat', 'dairy'].includes(c));
  if (w.life === 'once' && (a > 0 || animalClass) && v > 0) return 'both';
  if (w.life === 'once' && (a > 0 || animalClass)) return 'animal';
  if (w.life === 'once') return 'vegetable';
  return 'mineral';
}

function finding(topic: Topic, query: Query, verdict: Verdict, reveal: Record<string, string[]>, claims: Claim[], settled = true): Finding {
  return { topic, query, verdict, reveal, claims, settled };
}

/** What a related or does term connects to, strongest field first. */
function connection(w: PoolWord, term: string): { field: string; text: string } | null {
  const t = singular(term.toLowerCase());
  const lists: [string, string[]][] = [
    ['related', w.related],
    ['where', w.where],
    ['classes', w.classes],
    ['uses', w.uses.filter((u) => u !== 'none')],
    ['madeOf', w.madeOf],
    ['parts', w.parts],
    ['kind', [w.kind]],
  ];
  for (const [field, list] of lists) {
    const hit = list.find((v) => mentions(v, t) || v === t || singular(v) === t);
    if (hit) return { field, text: hit };
  }
  const texts: [string, string[]][] = [
    ['does', w.does],
    ['lore', w.lore],
    ['kennings', w.kennings],
    ['sound', [w.sound]],
    ['shape', [w.shape]],
  ];
  for (const [field, list] of texts) {
    const hit = list.find((v) => v && mentions(v, t));
    if (hit) return { field, text: hit };
  }
  return null;
}

export function evaluate(w: PoolWord, q: Query): Finding {
  switch (q.topic) {
    case 'life': {
      const alive = w.life === 'alive';
      const once = w.life === 'once';
      const verdict: Verdict = alive ? 'yes' : once ? (q.ever ? 'yes' : 'mixed') : 'no';
      return finding('life', q, verdict, { life: [w.life] }, [{ field: 'life', value: w.life, holds: true }]);
    }
    case 'class': {
      if (q.kind) {
        const yes = w.kind === q.kind || (q.kind === 'object' && w.state === 'solid' && w.origin === 'made' && w.kind !== 'place' && w.kind !== 'building');
        return finding('class', q, yes ? 'yes' : 'no', { kind: [w.kind], cls: [q.kind] }, [{ field: 'kindish', value: q.kind, holds: yes }]);
      }
      const cls = q.cls as ClassName;
      // jewellers call gems stones, so "is it a stone?" is true of a ruby
      const gemStone = cls === 'rock' && w.classes.includes('gem') && /\bstone/.test(q.said ?? '');
      const yes = w.classes.includes(cls) || gemStone || (cls === 'food' && w.edible && (w.kind === 'food' || w.kind === 'drink'));
      const others = w.classes.filter((c) => c !== cls);
      return finding('class', q, yes ? 'yes' : 'no', { cls: [cls], kind: [w.kind], other: common('classes', others, 2) }, [
        { field: 'classes', value: gemStone ? 'gem' : cls, holds: yes },
        ...common('classes', others, 2).map((c) => ({ field: 'classes', value: c, holds: true })),
      ]);
    }
    case 'kingdom': {
      const k = kingdomOf(w);
      return finding('kingdom', q, 'info', { kingdom: [k], kind: [w.kind] }, [{ field: 'kingdom', value: k, holds: true }]);
    }
    case 'origin': {
      const natural = w.origin === 'nature';
      const yes = q.natural ? natural : !natural;
      return finding('origin', q, yes ? 'yes' : 'no', { origin: [w.origin] }, [{ field: 'origin', value: w.origin, holds: true }]);
    }
    case 'state': {
      const s = w.state;
      let yes: boolean;
      if (q.state === 'abstract') yes = s === 'abstract';
      else if (q.state === 'physical') yes = s !== 'abstract';
      else yes = s === q.state;
      return finding('state', q, yes ? 'yes' : 'no', { state: [s] }, [{ field: 'state', value: s, holds: true }]);
    }
    case 'size': {
      if (w.size.length === 0) return finding('size', q, 'none', { state: [w.state] }, [{ field: 'size', value: 'none', holds: true }]);
      const ranks = w.size.map(sizeRank);
      const min = Math.min(...ranks);
      const max = Math.max(...ranks);
      const range = [SIZE_ORDER[min]!, SIZE_ORDER[max]!];
      const claims: Claim[] = [{ field: 'sizeRange', value: `${range[0]}-${range[1]}`, holds: true }];
      if (q.mode === 'open' || (!q.sizes && !q.compare)) return finding('size', q, 'info', { size: range }, claims);
      if (q.compare && q.ref) {
        const r = sizeRank(q.ref);
        const verdict: Verdict = q.compare === 'bigger' ? (min > r ? 'yes' : max <= r ? 'no' : 'mixed') : max < r ? 'yes' : min >= r ? 'no' : 'mixed';
        return finding('size', q, verdict, { size: range, ref: [q.ref] }, claims);
      }
      const asked = q.sizes ?? [];
      const inside = w.size.filter((s) => asked.includes(s)).length;
      const verdict: Verdict = inside === w.size.length ? 'yes' : inside === 0 ? 'no' : 'mixed';
      return finding('size', q, verdict, { size: range, asked: asked }, claims);
    }
    case 'where': {
      const places = w.where;
      if (q.mode === 'open' || !q.places) return finding('where', q, 'info', { place: common('where', places, 2) }, common('where', places, 2).map((p) => ({ field: 'where', value: p, holds: true })));
      const hit = places.filter((p) => q.places!.includes(p));
      const anywhere = places.includes('anywhere');
      if (hit.length === 0 && anywhere) {
        return finding('where', q, 'mixed', { place: ['anywhere'] }, [{ field: 'where', value: 'anywhere', holds: true }]);
      }
      if (hit.length > 0 || anywhere) {
        const more = places.filter((p) => !hit.includes(p));
        return finding('where', q, 'yes', { place: hit.length ? hit : ['anywhere'], more: common('where', more, 1) }, [
          ...(hit.length ? hit : ['anywhere']).map((p) => ({ field: 'where', value: p, holds: true })),
          ...common('where', more, 1).map((p) => ({ field: 'where', value: p, holds: true })),
        ]);
      }
      return finding('where', q, 'soft', { place: common('where', places, 1), asked: q.places }, [
        ...q.places.map((p) => ({ field: 'where', value: p, holds: false })),
        ...common('where', places, 1).map((p) => ({ field: 'where', value: p, holds: true })),
      ]);
    }
    case 'indoor': {
      const inside = w.where.some((p) => INDOOR.includes(p));
      const outside = w.where.some((p) => OUTDOOR.includes(p));
      const worn = w.where.includes('worn') || w.where.includes('anywhere');
      const both = (inside && outside) || worn;
      const asked = q.inside ? inside : outside;
      const verdict: Verdict = w.state === 'abstract' && !inside && !outside ? 'none' : both ? 'mixed' : asked ? 'yes' : 'no';
      return finding('indoor', q, verdict, { side: [inside ? 'inside' : '', outside ? 'outside' : ''].filter(Boolean), place: common('where', w.where, 1) }, [
        { field: 'indoor', value: inside ? 'yes' : 'no', holds: true },
        { field: 'outdoor', value: outside || worn ? 'yes' : 'no', holds: true },
      ]);
    }
    case 'material': {
      const mats = w.madeOf;
      if (mats.length === 0) return finding('material', q, 'none', { state: [w.state] }, [{ field: 'madeOf', value: 'none', holds: true }]);
      if (q.mode === 'open' || (!q.materials && !q.term)) {
        return finding('material', q, 'info', { material: common('madeOf', mats, 2) }, common('madeOf', mats, 2).map((m) => ({ field: 'madeOf', value: m, holds: true })));
      }
      if (q.materials) {
        const hit = mats.filter((m) => q.materials!.includes(m));
        if (hit.length > 0) return finding('material', q, 'yes', { material: hit, more: common('madeOf', mats.filter((m) => !hit.includes(m)), 1) }, hit.map((m) => ({ field: 'madeOf', value: m, holds: true })));
        return finding('material', q, 'soft', { material: common('madeOf', mats, 1), asked: q.materials }, [
          ...q.materials.map((m) => ({ field: 'madeOf', value: m, holds: false })),
          { field: 'madeOf', value: mats[0]!, holds: true },
        ]);
      }
      const link = connection(w, q.term!);
      if (link) return finding('material', q, 'yes', { link: [link.text], material: common('madeOf', mats, 1) }, [{ field: `mention:${link.field}`, value: q.term!, holds: true }]);
      return finding('material', q, 'unsure', { material: common('madeOf', mats, 2) }, common('madeOf', mats, 2).map((m) => ({ field: 'madeOf', value: m, holds: true })), false);
    }
    case 'use': {
      const uses = w.uses.filter((u) => u !== 'none');
      if (q.mode === 'open' || !q.use) {
        if (uses.length === 0) return finding('use', q, 'none', { does: pick(w.does, 1) }, [{ field: 'uses', value: 'none', holds: true }, ...pick(w.does, 1).map((d) => ({ field: 'does', value: d, holds: true }))]);
        return finding('use', q, 'info', { use: common('uses', uses, 2), does: pick(w.does, 1) }, [
          ...common('uses', uses, 2).map((u) => ({ field: 'uses', value: u, holds: true })),
          ...pick(w.does, 1).map((d) => ({ field: 'does', value: d, holds: true })),
        ]);
      }
      if ((uses as string[]).includes(q.use)) {
        return finding('use', q, 'yes', { use: [q.use], does: pick(w.does, 1) }, [{ field: 'uses', value: q.use, holds: true }, ...pick(w.does, 1).map((d) => ({ field: 'does', value: d, holds: true }))]);
      }
      const asked = q.said ?? q.use;
      const doesHit = w.does.find((d) => mentions(d, asked));
      if (doesHit) return finding('use', q, 'yes', { does: [doesHit] }, [{ field: 'does', value: doesHit, holds: true }]);
      return finding('use', q, uses.length === 0 ? 'no' : 'soft', { use: common('uses', uses, 1), does: pick(w.does, 1), asked: [q.use] }, [
        { field: 'uses', value: q.use, holds: false },
        ...pick(w.does, 1).map((d) => ({ field: 'does', value: d, holds: true })),
      ]);
    }
    case 'edible': {
      return finding('edible', q, w.edible ? 'yes' : 'no', { taste: w.taste ? [w.taste] : [], kind: [w.kind] }, [{ field: 'edible', value: String(w.edible), holds: true }]);
    }
    case 'sound': {
      if (!w.sound) return finding('sound', q, q.term === 'quiet' ? 'yes' : 'no', {}, [{ field: 'sound', value: 'none', holds: true }]);
      const claims: Claim[] = [{ field: 'sound', value: w.sound, holds: true }];
      if (q.term === 'loud') return finding('sound', q, LOUD.test(w.sound) ? 'yes' : QUIET.test(w.sound) ? 'no' : 'info', { sound: [w.sound] }, claims);
      if (q.term === 'quiet') return finding('sound', q, QUIET.test(w.sound) ? 'yes' : LOUD.test(w.sound) ? 'no' : 'info', { sound: [w.sound] }, claims);
      return finding('sound', q, q.mode === 'open' ? 'info' : 'yes', { sound: [w.sound] }, claims);
    }
    case 'touch': {
      if (w.touch.length === 0) return finding('touch', q, 'none', { state: [w.state] }, [{ field: 'touch', value: 'none', holds: true }]);
      if (q.mode === 'open' || !q.touch) return finding('touch', q, 'info', { touch: common('touch', w.touch, 2) }, common('touch', w.touch, 2).map((t) => ({ field: 'touch', value: t, holds: true })));
      if (w.touch.includes(q.touch)) return finding('touch', q, 'yes', { touch: [q.touch], more: common('touch', w.touch.filter((t) => t !== q.touch), 1) }, [{ field: 'touch', value: q.touch, holds: true }, ...common('touch', w.touch.filter((t) => t !== q.touch), 1).map((t) => ({ field: 'touch', value: t, holds: true }))]);
      const opposite = (TOUCH_OPPOSITES[q.touch] ?? []).find((t) => w.touch.includes(t as never));
      if (opposite) return finding('touch', q, 'no', { touch: [opposite], asked: [q.touch] }, [{ field: 'touch', value: opposite, holds: true }]);
      return finding('touch', q, 'unsure', { touch: common('touch', w.touch, 2) }, common('touch', w.touch, 2).map((t) => ({ field: 'touch', value: t, holds: true })), false);
    }
    case 'color': {
      if (w.colors.length === 0) return finding('color', q, 'none', { state: [w.state] }, [{ field: 'colors', value: 'none', holds: true }]);
      if (q.mode === 'open' || !q.color) return finding('color', q, 'info', { color: common('colors', w.colors, 2) }, common('colors', w.colors, 2).map((c) => ({ field: 'colors', value: c, holds: true })));
      if (w.colors.includes(q.color) || w.colors.includes('many')) return finding('color', q, 'yes', { color: [w.colors.includes(q.color) ? q.color : 'many'] }, [{ field: 'colors', value: w.colors.includes(q.color) ? q.color : 'many', holds: true }]);
      return finding('color', q, 'soft', { color: common('colors', w.colors, 1), asked: [q.color] }, [{ field: 'colors', value: q.color, holds: false }, { field: 'colors', value: common('colors', w.colors, 1)[0]!, holds: true }]);
    }
    case 'shape': {
      if (!w.shape) return finding('shape', q, 'none', { state: [w.state] }, [{ field: 'shape', value: 'none', holds: true }]);
      const yes = q.term ? mentions(w.shape, q.term) : false;
      return finding('shape', q, q.term ? (yes ? 'yes' : 'info') : 'info', { shape: [w.shape] }, [{ field: 'shape', value: w.shape, holds: true }]);
    }
    case 'smell': {
      if (!w.smell) return finding('smell', q, 'none', {}, [{ field: 'smell', value: 'none', holds: true }]);
      return finding('smell', q, q.mode === 'open' ? 'info' : 'yes', { smell: [w.smell] }, [{ field: 'smell', value: w.smell, holds: true }]);
    }
    case 'taste': {
      if (!w.edible || !w.taste) return finding('taste', q, 'none', { kind: [w.kind] }, [{ field: 'edible', value: String(w.edible), holds: true }]);
      const yes = q.term ? mentions(w.taste, q.term) : false;
      return finding('taste', q, q.term ? (yes ? 'yes' : 'info') : 'info', { taste: [w.taste] }, [{ field: 'taste', value: w.taste, holds: true }]);
    }
    case 'motion': {
      const moves = w.motion !== 'still';
      return finding('motion', q, q.mode === 'open' ? 'info' : moves ? 'yes' : 'no', { motion: [w.motion] }, [{ field: 'motion', value: w.motion, holds: true }]);
    }
    case 'power': {
      return finding('power', q, w.power ? 'yes' : 'no', { power: [String(w.power)] }, [{ field: 'power', value: String(w.power), holds: true }]);
    }
    case 'era': {
      const old = w.era === 'ancient' || w.era === 'old' || w.era === 'always';
      const verdict: Verdict = q.mode === 'open' ? 'info' : q.old ? (old ? 'yes' : 'no') : w.era === 'modern' ? 'yes' : 'no';
      return finding('era', q, verdict, { era: [w.era] }, [{ field: 'era', value: w.era, holds: true }]);
    }
    case 'parts': {
      if (q.mode === 'open' || !q.term) {
        if (w.parts.length === 0) return finding('parts', q, 'none', {}, [{ field: 'parts', value: 'none', holds: true }]);
        return finding('parts', q, 'info', { part: common('parts', w.parts, 2) }, common('parts', w.parts, 2).map((p) => ({ field: 'parts', value: p, holds: true })));
      }
      const hit = w.parts.find((p) => mentions(p, q.term!)) ?? w.madeOf.find((m) => mentions(m, q.term!));
      if (hit) return finding('parts', q, 'yes', { part: [hit] }, [{ field: 'parts', value: hit, holds: true }]);
      return finding('parts', q, 'unsure', { part: common('parts', w.parts, 2) }, common('parts', w.parts, 2).map((p) => ({ field: 'parts', value: p, holds: true })), false);
    }
    case 'related': {
      if (q.mode === 'open' || !q.term) return finding('related', q, 'info', { related: common('related', w.related, 2) }, common('related', w.related, 2).map((r) => ({ field: 'related', value: r, holds: true })));
      const link = connection(w, q.term);
      if (link) {
        const strong = ['related', 'where', 'classes', 'uses', 'madeOf', 'parts', 'kind'].includes(link.field);
        return finding('related', q, strong ? 'yes' : 'mixed', { link: [link.text], field: [link.field] }, [{ field: `mention:${link.field}`, value: q.term, holds: true }]);
      }
      return finding('related', q, 'soft', { related: common('related', w.related, 1), asked: [q.term] }, [
        { field: 'mention:any', value: q.term, holds: false },
        ...common('related', w.related, 1).map((r) => ({ field: 'related', value: r, holds: true })),
      ]);
    }
    case 'does': {
      const term = (q.term ?? '').toLowerCase();
      if (q.mode === 'open') return finding('does', q, 'info', { does: pick(w.does, 2) }, pick(w.does, 2).map((d) => ({ field: 'does', value: d, holds: true })));
      if (/^grow/.test(term) && w.life === 'alive') return finding('does', q, 'yes', { does: pick(w.does, 1) }, [{ field: 'life', value: 'alive', holds: true }]);
      if (/^(eat|breathe)/.test(term) && w.kind === 'animal') return finding('does', q, 'yes', { does: pick(w.does, 1) }, [{ field: 'kind', value: 'animal', holds: true }]);
      if (/^(grow|eat|breathe|think|feel|sleep|die)/.test(term) && w.life !== 'alive') {
        return finding('does', q, 'no', { life: [w.life] }, [{ field: 'life', value: w.life, holds: true }]);
      }
      const words = term === 'fly' ? ['fly', 'flies', 'flight', 'soar', 'wing'] : term === 'swim' ? ['swim', 'dive', 'paddle'] : [term];
      const hit = [...w.does, ...w.lore, ...w.kennings].find((d) => words.some((t) => mentions(d, t)));
      if (hit) return finding('does', q, 'yes', { link: [hit] }, [{ field: 'mention:does', value: words.find((t) => mentions(hit, t))!, holds: true }]);
      if (term === 'fly' && w.uses.includes('fly')) return finding('does', q, 'yes', { does: pick(w.does, 1) }, [{ field: 'uses', value: 'fly', holds: true }]);
      if (w.life === 'never' && w.motion === 'still' && /^(walk|run|jump|swim|fly|crawl|climb|dance|hop|swing)/.test(term)) {
        return finding('does', q, 'no', { motion: [w.motion] }, [{ field: 'motion', value: 'still', holds: true }, { field: 'life', value: 'never', holds: true }]);
      }
      return finding('does', q, 'unsure', { does: pick(w.does, 2) }, pick(w.does, 2).map((d) => ({ field: 'does', value: d, holds: true })), false);
    }
    case 'opposite':
      return finding('opposite', q, w.opposite ? 'info' : 'none', { opposite: w.opposite ? [w.opposite] : [] }, [{ field: 'opposite', value: w.opposite || 'none', holds: true }]);
    case 'length':
      return finding('length', q, 'info', { length: [String(w.word.length)] }, [{ field: 'length', value: String(w.word.length), holds: true }]);
    case 'syllables':
      return finding('syllables', q, 'info', { syllables: [String(w.syllables)] }, [{ field: 'syllables', value: String(w.syllables), holds: true }]);
    case 'rhyme':
      return finding('rhyme', q, w.rhymes.length ? 'info' : 'none', { rhyme: pick(w.rhymes, 1), syllables: [String(w.syllables)] }, [
        ...pick(w.rhymes, 1).map((r) => ({ field: 'rhymes', value: r, holds: true })),
        { field: 'syllables', value: String(w.syllables), holds: true },
      ]);
    case 'describe':
    default:
      return finding('describe', q, 'info', { kind: [w.kind], life: [w.life] }, [
        { field: 'kind', value: w.kind, holds: true },
        { field: 'life', value: w.life, holds: true },
      ]);
  }
}

/** Independent check of one claim against the data. Used by the truth tests. */
export function claimHolds(w: PoolWord, c: Claim): boolean {
  const has = (list: readonly string[]) => list.includes(c.value);
  let actual: boolean;
  switch (c.field) {
    case 'life': actual = w.life === c.value; break;
    case 'classes': actual = has(w.classes) || (c.value === 'food' && w.edible && (w.kind === 'food' || w.kind === 'drink')); break;
    case 'kindish': actual = w.kind === c.value || (c.value === 'object' && w.state === 'solid' && w.origin === 'made' && w.kind !== 'place' && w.kind !== 'building'); break;
    case 'kind': actual = w.kind === c.value; break;
    case 'kingdom': actual = kingdomOf(w) === c.value; break;
    case 'origin': actual = w.origin === c.value; break;
    case 'state': actual = w.state === c.value; break;
    case 'size': actual = c.value === 'none' ? w.size.length === 0 : has(w.size); break;
    case 'sizeRange': {
      const ranks = w.size.map(sizeRank);
      actual = c.value === `${SIZE_ORDER[Math.min(...ranks)]}-${SIZE_ORDER[Math.max(...ranks)]}`;
      break;
    }
    case 'where': actual = has(w.where); break;
    case 'indoor': actual = (w.where.some((p) => INDOOR.includes(p)) ? 'yes' : 'no') === c.value; break;
    case 'outdoor': actual = (w.where.some((p) => OUTDOOR.includes(p)) || w.where.includes('worn') || w.where.includes('anywhere') ? 'yes' : 'no') === c.value; break;
    case 'madeOf': actual = c.value === 'none' ? w.madeOf.length === 0 : has(w.madeOf); break;
    case 'uses': actual = c.value === 'none' ? w.uses.every((u) => u === 'none') : has(w.uses); break;
    case 'does': actual = has(w.does); break;
    case 'edible': actual = String(w.edible) === c.value; break;
    case 'sound': actual = c.value === 'none' ? !w.sound : w.sound === c.value; break;
    case 'touch': actual = c.value === 'none' ? w.touch.length === 0 : has(w.touch); break;
    case 'colors': actual = c.value === 'none' ? w.colors.length === 0 : has(w.colors); break;
    case 'shape': actual = c.value === 'none' ? !w.shape : w.shape === c.value; break;
    case 'smell': actual = c.value === 'none' ? !w.smell : w.smell === c.value; break;
    case 'taste': actual = w.taste === c.value; break;
    case 'motion': actual = w.motion === c.value; break;
    case 'power': actual = String(w.power) === c.value; break;
    case 'era': actual = w.era === c.value; break;
    case 'parts': actual = c.value === 'none' ? w.parts.length === 0 : has(w.parts) || has(w.madeOf); break;
    case 'related': actual = has(w.related); break;
    case 'opposite': actual = (w.opposite || 'none') === c.value; break;
    case 'length': actual = String(w.word.length) === c.value; break;
    case 'syllables': actual = String(w.syllables) === c.value; break;
    case 'rhymes': actual = has(w.rhymes); break;
    case 'kennings': actual = has(w.kennings); break;
    case 'lore': actual = has(w.lore); break;
    default:
      if (c.field.startsWith('mention:')) {
        const f = c.field.slice('mention:'.length);
        actual = f === 'any' ? connection(w, c.value) !== null : connection(w, c.value) !== null || [...w.does, ...w.lore, ...w.kennings].some((t) => mentions(t, c.value));
      } else {
        return false;
      }
  }
  return actual === c.holds;
}
