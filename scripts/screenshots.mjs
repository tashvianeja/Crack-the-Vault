/**
 * Plays Level 1 end to end and saves a screenshot of every screen, at phone and
 * laptop sizes. The word is found with chat guesses through the API, as the
 * browser tests do. Needs a running server (npm run dev, or npm run build && npm start)
 * with no AI keys set, so the rule-based guards answer.
 *
 *   node scripts/screenshots.mjs [baseUrl] [outDir]
 */
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

/** Guards never say their word, so the script finds it the honest way: chat guesses through the API. */
const POOL = JSON.parse(readFileSync('src/server/deduce/data/pool.json', 'utf8'));
const article = (w) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);
async function findWord(page, attemptId, rule) {
  const words = POOL.filter((e) => rule.tiers.includes(e.tier) && rule.kinds.includes(e.kind)).map((e) => e.word);
  const say = async (text) => (await page.request.post(`${base}/api/attempt/message`, { data: { attemptId, text } })).json();
  const batches = [[]];
  for (const w of words) {
    const last = batches[batches.length - 1];
    if (`Is it ${[...last, w].map(article).join(', ')}?`.length > 280) batches.push([w]);
    else last.push(w);
  }
  // A list holding the word names no wrong guesses back; a single name comes back right or wrong.
  const holds = async (group) => {
    const reply = await say(`Is it ${group.map(article).join(', ')}?`);
    return group.length === 1 ? reply.guesses.some((g) => g.verdict === 'right') : reply.guesses.length === 0;
  };
  for (let group of batches) {
    if (!(await holds(group))) continue;
    while (group.length > 1) {
      const half = group.slice(0, Math.ceil(group.length / 2));
      group = (await holds(half)) ? half : group.slice(half.length);
    }
    return group[0];
  }
  throw new Error('Word not found');
}

const base = process.argv[2] ?? 'http://localhost:3000';
const out = process.argv[3] ?? 'docs/screenshots';
await mkdir(out, { recursive: true });

const sizes = [
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'laptop', viewport: { width: 1366, height: 820 }, deviceScaleFactor: 1 },
];

const browser = await chromium.launch();
for (const size of sizes) {
  const context = await browser.newContext({ ...size, reducedMotion: 'reduce' });
  const page = await context.newPage();
  let attemptId = '';
  page.on('response', async (r) => {
    if (r.url().includes('/api/attempt/start') && r.ok()) attemptId = (await r.json()).attemptId;
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (name) => page.screenshot({ path: `${out}/${size.name}-${name}.png` });

  await page.goto(base);
  await page.waitForSelector('.title-screen');
  await shot('01-title');

  await page.getByRole('button', { name: /initiate breach/i }).click();
  await page.waitForSelector('.dialog-intro[open]');
  await shot('02-world-intro');
  await page.getByRole('button', { name: /accept contract/i }).click();
  await page.waitForTimeout(150);
  await shot('03-map');

  await page.locator('#node-w1-l01').click();
  await page.waitForSelector('.dialog-briefing[open]');
  await shot('04-briefing');
  await page.locator('.dialog-briefing').getByRole('button', { name: /initiate breach/i }).click();

  await page.waitForSelector('.msg-guard');
  const askGuard = async (text, count) => {
    await page.fill('#message', text);
    await page.keyboard.press('Enter');
    await page.waitForFunction((n) => document.querySelectorAll('.msg-guard:not(.is-pending)').length >= n, count);
  };
  await askGuard('Is it bigger than a dog?', 2);
  await askGuard('Where does it live?', 3);
  await askGuard('Is it a cat?', 4);
  await page.waitForTimeout(300);
  await shot('05-hack');

  if (size.name === 'phone') {
    await page.getByRole('button', { name: /keypad/i }).first().click();
    await page.waitForSelector('.dialog-sheet[open]');
  }
  await page.waitForTimeout(200);
  await shot('08-clue-board');
  const word = await findWord(page, attemptId, { tiers: [1], kinds: ['animal'] });
  await page.fill('#guess', 'WRONGWORD');
  await page.locator('.kp-enter').click();
  await page.waitForSelector('.kp-status.is-denied');
  await shot('06-denied');
  await page.fill('#guess', word);
  await page.locator('.kp-enter').click();
  await page.waitForSelector('.dialog-vault[open]');
  await page.waitForTimeout(400);
  await shot('07-vault-open');
  await page.getByRole('button', { name: /back to map/i }).click();
  await page.waitForSelector('.map-screen');
  await shot('09-map-progress');

  for (const [route, name] of [
    ['#/dossier', '10-dossier'],
    ['#/settings', '11-settings'],
    ['#/about', '12-about'],
    ['#/map/2', '13-sealed-world'],
    ['#/help', '14-help'],
  ]) {
    await page.goto(`${base}/${route}`);
    await page.waitForTimeout(500);
    await shot(name);
  }

  // Practice drill 2, with its first tip, then a cryptic answer.
  await page.goto(`${base}/#/play/trial-2`);
  await page.waitForSelector('.coach');
  await page.waitForTimeout(400);
  await shot('15-practice-tip');
  await page.getByRole('button', { name: /next tip/i }).click();
  await page.fill('#message', 'Where would I find it?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.msg-guard:not(.is-pending)').length >= 2);
  await page.waitForTimeout(400);
  await shot('16-practice-clue');
  await page.goto(`${base}/#/map`);
  await page.waitForSelector('.map-screen');
  await page.getByRole('button', { name: 'How to play' }).click();
  await page.waitForSelector('.dialog-help[open]');
  await page.waitForTimeout(400);
  await shot('17-help-panel');
  if (errors.length) console.log(size.name, 'console errors:', errors);
  await context.close();
}
await browser.close();
console.log(`Saved screenshots to ${out}`);
