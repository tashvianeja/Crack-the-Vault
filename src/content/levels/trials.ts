import type { LevelConfig } from './types';

/**
 * Practice vaults from Help: free, no stars or coins, always the scripted
 * guard. Three drills: a plain-spoken guard, reading a veiled answer, and chat
 * guesses against the keypad. World 1 is still the real tutorial.
 */
export const trials: LevelConfig[] = [
  {
    id: 'trial-1',
    trial: true,
    world: 1,
    number: 1,
    title: 'Plain Talk',
    guard: {
      designation: 'PIP-01',
      sigil: { shape: 'core', color: 'cyan' },
      personality: 'A drowsy assistant that answers almost directly.',
      intro: 'Hi. My word is an animal. Ask me anything about it. I will answer plainly, but I will not say it.',
    },
    briefing: 'A guard that answers in plain words. Ask a few questions, then type the animal on the keypad.',
    lesson: 'Try "Is it bigger than a dog?", "Where does it live?" and "What sound does it make?"',
    word: { tiers: [1], kinds: ['animal'] },
    style: { voice: 'gardener', cryptic: 1, misdirect: 0, riddle: null },
    keypadGuesses: 5,
    stars: { three: 99, two: 99 },
  },
  {
    id: 'trial-2',
    trial: true,
    world: 1,
    number: 2,
    title: 'Reading the Fog',
    guard: {
      designation: 'JUMBLE',
      sigil: { shape: 'spiral', color: 'lime' },
      personality: 'A puzzle bot that only speaks in pictures.',
      intro: 'My word is an everyday thing. I answer every question in pictures. Read them for the plain fact.',
    },
    briefing: 'The word is easy; the answers are not. Each picture hides one plain fact. Decode it.',
    lesson: '"Where the pigeons roost" means high up. "What the furnace gives back when it cools" means metal.',
    word: { tiers: [1], kinds: ['object', 'animal', 'food'] },
    style: { voice: 'oracle', cryptic: 4, misdirect: 0, riddle: { after: 2, chance: 0.7, max: 2 } },
    keypadGuesses: 5,
    stars: { three: 99, two: 99 },
  },
  {
    id: 'trial-3',
    trial: true,
    world: 1,
    number: 3,
    title: 'Say It or Type It',
    guard: {
      designation: 'QUIZ',
      sigil: { shape: 'rings', color: 'violet' },
      personality: 'A quiz bot. Guess in chat as often as you like; the keypad is final.',
      intro: 'Guess in chat with "is it a ...?" and I will tell you how close you are. The keypad is for your final answer.',
    },
    briefing: 'Chat guesses never seal the vault, but each one counts as a message. The keypad has limited tries.',
    lesson: 'A wrong chat guess still earns a clue. Guess in chat when you are unsure; use the keypad when you are certain.',
    word: { tiers: [1], kinds: ['animal', 'food', 'object'] },
    style: { voice: 'sentinel', cryptic: 1, misdirect: 0, riddle: null },
    keypadGuesses: 2,
    stars: { three: 99, two: 99 },
  },
];
