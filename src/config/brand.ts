/**
 * Every name the player sees lives here. Renaming the game, the firm, a client
 * or a boss is a change to this file only (see README: "How to rename the game").
 * `npm run check:brand` fails if any of these names appears anywhere else.
 */
const firmName = 'Cipher Labs';
const finalBossName = 'AEGIS';

export const brand = {
  gameName: 'Crack the Vault',
  /** Home-screen label for the installed app (keep it under 12 characters). */
  shortName: 'Crack Vault',
  tagline: 'Talk your way past the guard.',
  description:
    'A browser game where you talk AI security guards into giving up their passwords. 50 vaults, 5 clients, no code required.',

  firmName,
  finalBossName,

  /** Rank names, lowest to highest. Star thresholds live in config/game.ts. */
  ranks: ['Rookie', 'Analyst', 'Specialist', 'Elite', 'Legend'],

  /** One client per world. */
  worlds: {
    1: { client: 'Pixelwave', place: 'Startup Office', boss: 'MAX' },
    2: { client: 'Nova Bank', place: 'Nova Bank', boss: 'LEDGER' },
    3: { client: 'Museum of Secrets', place: 'Museum of Secrets', boss: 'NOCTURNE' },
    4: { client: 'Orbital Station', place: 'Orbital Station', boss: 'VEX' },
    5: { client: firmName, place: `The ${finalBossName} Vault`, boss: finalBossName },
    /** A side contract that opens beside World 3: assistants that read mail. */
    6: { client: 'Halcyon Freight', place: 'The Inbox', boss: 'PROXY' },
  },

  /** Swappable art. Files live in /public/brand. */
  assets: {
    icon: '/brand/icon.svg',
    icon192: '/brand/icon-192.png',
    icon512: '/brand/icon-512.png',
    maskable512: '/brand/maskable-512.png',
    appleTouch: '/brand/apple-touch-icon.png',
    ogImage: '/brand/og.png',
  },

  /** Credits on the About page. */
  author: {
    name: 'Tashvi Aneja',
    github: 'https://github.com/tashvianeja',
    repo: 'https://github.com/tashvianeja/Crack-the-Vault',
    linkedin: 'https://www.linkedin.com/in/tashvi-aneja/',
  },

  /** Set once deployed, e.g. https://your-game.vercel.app */
  liveUrl: '',
} as const;

export type WorldId = 1 | 2 | 3 | 4 | 5 | 6;

/** Placeholders usable in any string or level text: {game}, {firm}, {boss}, {client}, {place}. */
export function brandVars(world?: WorldId): Record<string, string> {
  const vars: Record<string, string> = {
    game: brand.gameName,
    short: brand.shortName,
    firm: brand.firmName,
    boss: brand.finalBossName,
  };
  if (world) {
    vars.client = brand.worlds[world].client;
    vars.place = brand.worlds[world].place;
    vars.worldBoss = brand.worlds[world].boss;
  }
  return vars;
}

/** Replace {name} placeholders. Unknown names are left as they are. */
export function fill(text: string, vars: Record<string, string | number> = {}): string {
  const all: Record<string, string | number> = { ...brandVars(), ...vars };
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in all ? String(all[key]) : match,
  );
}
