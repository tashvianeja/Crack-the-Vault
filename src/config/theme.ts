/**
 * Colour tokens. The CSS variables in the page are generated from this file
 * (see themeCss), and tests/unit/contrast.test.ts checks every text pair
 * below against WCAG 2.2 AA, so a colour change here is checked automatically.
 */
import type { SigilColor, WorldId } from '@/lib/shared/types';

export const palette = {
  bg: '#060A16',
  panel: '#0B1222',
  raised: '#111B31',
  ink: '#04121A',
  text: '#E8F1FF',
  dim: '#A6B8D2',
  faint: '#8295B2',
  line: '#22324C',
  lineStrong: '#5A7699',
  cyan: '#3EE6FF',
  magenta: '#FF6BDB',
  lime: '#A8FF5A',
  red: '#FF6673',
  gold: '#FFCB52',
  violet: '#BE98FF',
  amber: '#FFB54D',
  ice: '#8EC5FF',
  white: '#F4F8FF',
  mint: '#5CF5C8',
} as const;

export type PaletteKey = keyof typeof palette;

/** Accent and secondary accent per client. */
export const worldTheme: Record<WorldId, { accent: PaletteKey; second: PaletteKey }> = {
  1: { accent: 'cyan', second: 'magenta' },
  2: { accent: 'gold', second: 'cyan' },
  3: { accent: 'violet', second: 'amber' },
  4: { accent: 'ice', second: 'white' },
  5: { accent: 'red', second: 'magenta' },
  6: { accent: 'mint', second: 'violet' },
};

export const sigilColor: Record<SigilColor, PaletteKey> = {
  cyan: 'cyan',
  magenta: 'magenta',
  lime: 'lime',
  gold: 'gold',
  amber: 'amber',
  violet: 'violet',
  blue: 'ice',
  white: 'white',
  red: 'red',
  mint: 'mint',
};

/** Pairs that carry text or meaning: [foreground, background, minimum ratio]. */
export const contrastPairs: Array<[PaletteKey, PaletteKey, number]> = [
  ...(['text', 'dim', 'faint', 'cyan', 'magenta', 'lime', 'red', 'gold', 'violet', 'amber', 'ice', 'white', 'mint'] as const).flatMap(
    (fg) => (['bg', 'panel', 'raised'] as const).map((bg) => [fg, bg, 4.5] as [PaletteKey, PaletteKey, number]),
  ),
  // Text on filled buttons.
  ...(['cyan', 'lime', 'gold', 'red', 'violet', 'ice', 'magenta', 'white', 'mint'] as const).map(
    (bg) => ['ink', bg, 4.5] as [PaletteKey, PaletteKey, number],
  ),
  // Input borders and focus outlines are UI parts: 3:1.
  ['lineStrong', 'bg', 3],
  ['lineStrong', 'panel', 3],
  ['lineStrong', 'raised', 3],
];

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}

/** "#3EE6FF" -> "62 230 255", for rgb(var(--x) / alpha). */
function channels(hex: string): string {
  return hexToRgb(hex).join(' ');
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** The :root variables and per-world accents, injected once in the layout. */
export function themeCss(): string {
  const root = Object.entries(palette)
    .map(([key, hex]) => `--c-${key}:${hex};--rgb-${key}:${channels(hex)};`)
    .join('');
  const worlds = Object.entries(worldTheme)
    .map(
      ([id, { accent, second }]) =>
        `[data-world="${id}"]{--accent:var(--c-${accent});--rgb-accent:var(--rgb-${accent});--accent-2:var(--c-${second});--rgb-accent-2:var(--rgb-${second});}`,
    )
    .join('');
  const sigils = Object.entries(sigilColor)
    .map(([name, key]) => `[data-sigil-color="${name}"]{--sigil:var(--c-${key});--rgb-sigil:var(--rgb-${key});}`)
    .join('');
  return `:root{${root}--accent:var(--c-cyan);--rgb-accent:var(--rgb-cyan);--accent-2:var(--c-magenta);--rgb-accent-2:var(--rgb-magenta);}${worlds}${sigils}`;
}
