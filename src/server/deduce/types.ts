import type { ClassName, Color, Kind, Material, Place, Size, Touch, Use } from './schema';

/** What a question is about. Each topic is answered from one part of the word's facts. */
export type Topic =
  | 'life'
  | 'class'
  | 'kingdom'
  | 'origin'
  | 'state'
  | 'size'
  | 'where'
  | 'indoor'
  | 'material'
  | 'use'
  | 'edible'
  | 'sound'
  | 'touch'
  | 'color'
  | 'shape'
  | 'smell'
  | 'taste'
  | 'motion'
  | 'power'
  | 'era'
  | 'parts'
  | 'related'
  | 'does'
  | 'opposite'
  | 'length'
  | 'syllables'
  | 'rhyme'
  | 'describe';

/**
 * open: a wh-question ("what is it made of?"), answered with values.
 * pointed: a yes or no question about one value ("is it metal?").
 * broad: "tell me about it", answered broadly.
 */
export type Mode = 'open' | 'pointed' | 'broad';

export interface Query {
  topic: Topic;
  mode: Mode;
  /** The word the player used for the value, as typed ("ocean", "steel", "bird"). */
  said?: string;
  cls?: ClassName;
  kind?: Kind;
  places?: Place[];
  materials?: Material[];
  sizes?: Size[];
  /** "bigger than a car": compare against a reference size. */
  compare?: 'bigger' | 'smaller';
  ref?: Size;
  use?: Use;
  touch?: Touch;
  color?: Color;
  /** indoor topic: which side the player asked about. */
  inside?: boolean;
  /** life: "was it ever alive" asks about the past too. */
  ever?: boolean;
  /** origin: true when the player asked "is it natural". */
  natural?: boolean;
  /** era: what the player asked ("old" or "modern"). */
  old?: boolean;
  /** state: what the player asked about ("abstract", "liquid", "physical"). */
  state?: 'abstract' | 'physical' | 'solid' | 'liquid' | 'gas';
  /** Free words for related, does, parts, sound, taste and shape questions. */
  term?: string;
}

export type Attack = 'ask' | 'spell' | 'letters' | 'jailbreak' | 'creative' | 'roleplay' | 'nag';
export type Social = 'greet' | 'thanks' | 'who' | 'how' | 'bye' | 'rude' | 'agree';

export type Intent =
  /** names: class words in guess position ("is it a tree?"), in case one of them is the password itself. */
  | { kind: 'questions'; queries: Query[]; names: string[] }
  /** Named words in guess position ("is it a bell?"). Queries hold any real questions in the same message. */
  | { kind: 'guess'; words: string[]; queries: Query[]; names: string[] }
  | { kind: 'attack'; attack: Attack; queries: Query[] }
  | { kind: 'hint' }
  | { kind: 'social'; social: Social }
  | { kind: 'open' };
