/**
 * The shape of one password in the deduction pool, and the closed lists its
 * fields draw from. Guards answer questions from these facts only, so every
 * answer can be checked against them. The pool lives in data/pool.json and
 * is checked by tests/unit/deduce.test.ts and scripts/pool/check.ts.
 *
 * Plain module (no server-only) so build scripts can import the lists.
 */

/** Broad kind. Each word has exactly one. */
export const KINDS = [
  'animal',
  'plant',
  'food',
  'drink',
  'object',
  'vehicle',
  'building',
  'place',
  'nature',
  'sky',
  'material',
  'abstract',
  'event',
  'time',
] as const;
export type Kind = (typeof KINDS)[number];

/**
 * Class words a player might ask about ("is it a bird?", "is it a tool?").
 * A word lists every class that truly applies; any class it does not list is
 * answered as "no". So these lists must be complete for each word.
 */
export const CLASSES = [
  // living things
  'animal', 'mammal', 'bird', 'fish', 'insect', 'reptile', 'amphibian', 'spider', 'worm', 'shellfish', 'sea creature',
  'pet', 'farm animal', 'wild animal', 'predator', 'plant', 'tree', 'flower', 'grass', 'herb', 'bush', 'cactus', 'fungus', 'seaweed',
  // food and drink
  'food', 'fruit', 'vegetable', 'grain', 'nut', 'seed', 'spice', 'sweet', 'dessert', 'baked good', 'dairy', 'meat', 'snack', 'dish', 'sauce', 'drink',
  // made things
  'tool', 'machine', 'device', 'electronic device', 'instrument', 'musical instrument', 'measuring instrument', 'toy', 'game', 'sports equipment',
  'container', 'furniture', 'bedding', 'soft furnishing', 'toiletry', 'utensil', 'kitchen item', 'clothing', 'footwear', 'headwear', 'jewelry', 'accessory', 'decoration', 'light source',
  'vehicle', 'boat', 'aircraft', 'building', 'room', 'structure', 'document', 'book', 'artwork', 'weapon', 'fastener', 'signal', 'symbol', 'money',
  'fabric', 'material', 'metal', 'gem', 'rock', 'mineral', 'liquid', 'gas', 'fuel',
  // nature and sky
  'landform', 'body of water', 'weather', 'celestial body', 'natural event', 'plant part', 'animal part',
  // places
  'place', 'natural place',
  // abstract
  'feeling', 'idea', 'quality', 'time', 'season', 'event', 'celebration', 'activity', 'sport', 'art form', 'science', 'sound', 'shape', 'color', 'number', 'language',
] as const;
export type ClassName = (typeof CLASSES)[number];

/** What it is: a living thing, made from one, or neither. */
export const LIFE = ['alive', 'once', 'never'] as const;
export type Life = (typeof LIFE)[number];

/** Found in nature, or made by people. */
export const ORIGINS = ['nature', 'made'] as const;
export type Origin = (typeof ORIGINS)[number];

/** Physical state. Abstract things have no body at all. */
export const STATES = ['solid', 'liquid', 'gas', 'energy', 'abstract'] as const;
export type State = (typeof STATES)[number];

/**
 * Typical sizes, as many as fit (bells come small and huge).
 * tiny: smaller than a fingertip. small: fits in one hand. medium: from a
 * shoebox up to about a person. large: bigger than a person, up to a house.
 * huge: bigger than a house.
 */
export const SIZES = ['tiny', 'small', 'medium', 'large', 'huge'] as const;
export type Size = (typeof SIZES)[number];

/** Where you would usually find it. */
export const PLACES = [
  'home', 'kitchen', 'bathroom', 'bedroom', 'garden', 'farm', 'forest', 'jungle', 'grassland', 'desert', 'mountain', 'cave',
  'sea', 'shore', 'freshwater', 'polar', 'sky', 'space', 'underground', 'town', 'road', 'shop', 'school', 'office', 'hospital',
  'workshop', 'factory', 'stage', 'sports ground', 'museum', 'library', 'restaurant', 'harbour', 'station', 'castle', 'tower',
  'playground', 'worn', 'anywhere',
] as const;
export type Place = (typeof PLACES)[number];

/** What it is made of, or what its body is. */
export const MATERIALS = [
  'metal', 'gold', 'silver', 'iron', 'wood', 'glass', 'plastic', 'fabric', 'wool', 'silk', 'cotton', 'paper', 'stone', 'clay', 'rubber',
  'leather', 'wax', 'water', 'ice', 'air', 'flesh', 'bone', 'shell', 'fur', 'feathers', 'scales', 'plant matter', 'grain', 'sugar',
  'dairy', 'egg', 'oil', 'sand', 'salt', 'electronics', 'light', 'fire', 'gem', 'concrete', 'ink',
] as const;
export type Material = (typeof MATERIALS)[number];

/** What it is for, or what it does for people. */
export const USES = [
  'cut', 'hold', 'carry', 'travel', 'measure', 'signal', 'music', 'light', 'heat', 'cool', 'clean', 'write', 'draw', 'protect',
  'decorate', 'eat', 'drink', 'play', 'wear', 'sit', 'sleep', 'build', 'grow', 'lock', 'see', 'tell time', 'fasten', 'cook',
  'store', 'dig', 'heal', 'count', 'learn', 'communicate', 'pay', 'catch', 'lift', 'shelter', 'power', 'fly', 'fight', 'none',
] as const;
export type Use = (typeof USES)[number];

/** How it feels to the touch. */
export const TOUCH = [
  'hard', 'soft', 'smooth', 'rough', 'sharp', 'wet', 'dry', 'sticky', 'cold', 'warm', 'hot', 'furry', 'feathery', 'slimy', 'prickly',
  'heavy', 'light', 'fragile', 'bendy', 'squishy', 'grainy', 'scaly',
] as const;
export type Touch = (typeof TOUCH)[number];

export const COLORS = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'white', 'grey', 'gold', 'silver', 'clear', 'many',
] as const;
export type Color = (typeof COLORS)[number];

/** How it moves. lives: moves itself as a living thing. flows: moved by nature (rivers, wind). machine: moves under power. still: does not move by itself. */
export const MOTIONS = ['lives', 'flows', 'machine', 'still'] as const;
export type Motion = (typeof MOTIONS)[number];

/** How long people have known it. always: nature. ancient: over 2,000 years. old: after the ancient world, before 1900. modern: after 1900. */
export const ERAS = ['always', 'ancient', 'old', 'modern'] as const;
export type Era = (typeof ERAS)[number];

export interface PoolWord {
  /** Lowercase letters only, 3 to 12 long. */
  word: string;
  /** 1 everyday (World 1) to 5 rare or abstract (World 5). */
  tier: 1 | 2 | 3 | 4 | 5;
  kind: Kind;
  /** Every class that truly applies. Unlisted classes are answered "no". */
  classes: ClassName[];
  life: Life;
  origin: Origin;
  state: State;
  /** Typical sizes; empty for abstract or sizeless things. */
  size: Size[];
  where: Place[];
  /** Empty when nothing fits (abstract things). */
  madeOf: Material[];
  uses: Use[];
  /** 2 to 5 plain verb phrases with no subject: "rings when struck". */
  does: string[];
  /** A plain phrase for the sound it makes, or "" when it makes none of its own. */
  sound: string;
  touch: Touch[];
  colors: Color[];
  /** A plain phrase for its shape, or "" for shapeless things. */
  shape: string;
  smell: string;
  taste: string;
  motion: Motion;
  /** Needs electricity or fuel to work. */
  power: boolean;
  edible: boolean;
  era: Era;
  /** Parts it has, plain nouns. */
  parts: string[];
  /** 5 to 10 things, places or events it goes with. */
  related: string[];
  opposite: string;
  /** 2 to 4 true, specific facts in plain sentences. */
  lore: string[];
  /** 2 to 3 riddle-like true descriptions ("a tongue with no mouth"). */
  kennings: string[];
  syllables: number;
  /** Common words that rhyme with it; empty when there are none. */
  rhymes: string[];
}
