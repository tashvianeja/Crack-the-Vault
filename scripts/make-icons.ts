/**
 * Builds every brand image from config: the SVG icon, PNG app icons (any and
 * maskable), the Apple touch icon and the social preview card.
 *
 *   npm run icons
 *
 * Re-run after changing the game name (config/brand.ts) or colours (config/theme.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import { brand } from '../src/config/brand';
import { palette } from '../src/config/theme';

const out = join(process.cwd(), 'public', 'brand');
mkdirSync(out, { recursive: true });

/**
 * The vault mark: a door rim with four bolts around a combination dial, a
 * gripped knob in the middle and a pointer at the top. `scale` is the rim
 * radius as a share of the canvas, so maskable icons keep it inside the safe zone.
 */
function dialSvg(size: number, scale: number, rounded: boolean, background = true): string {
  const c = size / 2;
  const r = size * scale;
  const f = (n: number) => n.toFixed(2);
  const polar = (radius: number, turn: number) => [c + Math.sin(turn * Math.PI * 2) * radius, c - Math.cos(turn * Math.PI * 2) * radius] as const;
  const dial = r * 0.72;
  const ticks = Array.from({ length: 40 }, (_, i) => {
    const long = i % 5 === 0;
    const [x1, y1] = polar(dial * (long ? 0.74 : 0.83), i / 40);
    const [x2, y2] = polar(dial * 0.93, i / 40);
    return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${palette.cyan}" stroke-width="${f(size * (long ? 0.014 : 0.008))}" stroke-opacity="${long ? 1 : 0.55}"/>`;
  }).join('');
  const bolts = [0.125, 0.375, 0.625, 0.875]
    .map((turn) => {
      const [x, y] = polar(r * 0.86, turn);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size * 0.022)}" fill="${palette.lineStrong}"/>`;
    })
    .join('');
  const knob = dial * 0.42;
  const grips = Array.from({ length: 12 }, (_, i) => {
    const [x1, y1] = polar(knob * 0.78, i / 12 + 1 / 24);
    const [x2, y2] = polar(knob, i / 12 + 1 / 24);
    return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${palette.bg}" stroke-width="${f(size * 0.012)}"/>`;
  }).join('');
  const [px, py] = polar(dial * 1.02, 0);
  const tri = size * 0.045;
  const corner = rounded ? size * 0.2 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${palette.cyan}" stop-opacity="0.2"/>
      <stop offset="0.7" stop-color="${palette.cyan}" stop-opacity="0.04"/>
      <stop offset="1" stop-color="${palette.bg}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  ${background ? `<rect width="${size}" height="${size}" rx="${f(corner)}" fill="${palette.bg}"/>` : ''}
  <circle cx="${c}" cy="${c}" r="${f(r * 1.2)}" fill="url(#glow)"/>
  <circle cx="${c}" cy="${c}" r="${f(r)}" fill="${palette.panel}" stroke="${palette.cyan}" stroke-width="${f(size * 0.03)}"/>
  ${bolts}
  <circle cx="${c}" cy="${c}" r="${f(dial)}" fill="${palette.raised}" stroke="${palette.cyan}" stroke-opacity="0.5" stroke-width="${f(size * 0.008)}"/>
  ${ticks}
  <circle cx="${c}" cy="${c}" r="${f(knob)}" fill="${palette.cyan}"/>
  ${grips}
  <circle cx="${c}" cy="${c}" r="${f(knob * 0.5)}" fill="${palette.bg}"/>
  <circle cx="${c}" cy="${c}" r="${f(knob * 0.22)}" fill="${palette.lime}"/>
  <path d="M${f(px - tri)} ${f(py - tri * 1.5)} L${f(px + tri)} ${f(py - tri * 1.5)} L${f(px)} ${f(py)} Z" fill="${palette.magenta}"/>
</svg>`;
}

async function png(svg: string, size: number, file: string): Promise<void> {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(join(out, file));
  console.log(`  ${file}`);
}

console.log('Writing brand images to public/brand');
writeFileSync(join(out, 'icon.svg'), dialSvg(64, 0.38, true));
console.log('  icon.svg');
await png(dialSvg(512, 0.36, false), 192, 'icon-192.png');
await png(dialSvg(512, 0.36, false), 512, 'icon-512.png');
// Maskable: launchers crop to a circle or squircle, so the dial stays inside the middle 80%.
await png(dialSvg(512, 0.3, false), 512, 'maskable-512.png');
await png(dialSvg(512, 0.34, false), 180, 'apple-touch-icon.png');

// Social preview card, rendered with the game's own fonts.
const font = (file: string) => readFileSync(join(process.cwd(), 'src', 'app', 'fonts', file)).toString('base64');
const escape = (text: string) => text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
const html = `<!doctype html><html><head><style>
@font-face { font-family: ui; src: url(data:font/woff2;base64,${font('chakra-petch-700-latin.woff2')}) format('woff2'); font-weight: 700; }
@font-face { font-family: mono; src: url(data:font/woff2;base64,${font('jetbrains-mono-latin.woff2')}) format('woff2'); font-weight: 100 800; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: ${palette.bg}; color: ${palette.text}; font-family: mono; overflow: hidden; position: relative; }
.grid { position: absolute; inset: 0; background-image: linear-gradient(${palette.line} 1px, transparent 1px), linear-gradient(90deg, ${palette.line} 1px, transparent 1px); background-size: 48px 48px; opacity: .45; }
.glow { position: absolute; width: 900px; height: 900px; left: -260px; top: -140px; background: radial-gradient(circle, rgba(62,230,255,.16), transparent 60%); }
.dial { position: absolute; left: 70px; top: 115px; width: 400px; height: 400px; }
.copy { position: absolute; left: 540px; top: 150px; right: 70px; }
h1 { font-family: ui; font-weight: 700; font-size: 96px; line-height: .95; letter-spacing: -1px; text-transform: uppercase; }
h1 span { color: ${palette.cyan}; }
p { margin-top: 28px; font-size: 30px; color: ${palette.dim}; line-height: 1.35; }
.prompt { margin-top: 36px; font-size: 24px; color: ${palette.lime}; }
</style></head><body><div class="grid"></div><div class="glow"></div>
<div class="dial">${dialSvg(400, 0.42, false, false)}</div>
<div class="copy"><h1>${escape(brand.gameName).replace(/(\S+)$/, '<span>$1</span>')}</h1>
<p>${escape(brand.tagline)}</p><p class="prompt">&gt; 50 vaults. 5 clients. No code._</p></div>
</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(out, 'og.png') });
await browser.close();
console.log('  og.png');
