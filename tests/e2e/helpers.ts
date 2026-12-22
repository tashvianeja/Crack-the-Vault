import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** The layout switches to the phone design below this width (see globals.css). */
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1366) < 760;

/**
 * Remember the attempt id of every vault the page starts, so a test can talk
 * to the same attempt through the API. Call before opening the level.
 */
export function watchAttempts(page: Page): () => string {
  let id = '';
  page.on('response', async (response) => {
    if (!response.url().includes('/api/attempt/start') || !response.ok()) return;
    try {
      id = ((await response.json()) as { attemptId: string }).attemptId;
    } catch {
      // A response the page dropped (navigation): the next start sets it.
    }
  });
  return () => {
    if (!id) throw new Error('No attempt started yet.');
    return id;
  };
}

/** Title screen to the hack screen of Level 1, the way a new player gets there. */
export async function openFirstLevel(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: /initiate breach/i }).click();
  const intro = page.locator('.dialog-intro[open]');
  await expect(intro).toBeVisible();
  await intro.getByRole('button', { name: /accept contract/i }).click();
  await page.locator('#node-w1-l01').click();
  const briefing = page.locator('.dialog-briefing[open]');
  await expect(briefing).toBeVisible();
  await briefing.getByRole('button', { name: /initiate breach/i }).click();
  await expect(page.locator('.msg-guard').first()).toBeVisible();
}

/** Send a chat message and return the guard's reply text. */
export async function ask(page: Page, text: string): Promise<string> {
  const before = await page.locator('.log > li').count();
  await page.locator('#message').fill(text);
  await page.locator('#message').press('Enter');
  await expect.poll(async () => page.locator('.log > li:not(.is-pending)').count()).toBeGreaterThan(before + 1);
  return page.locator('.log > li:not(.is-pending)').last().innerText();
}

/** Open the keypad (a sheet on phones) and enter a guess. */
export async function guess(page: Page, word: string): Promise<void> {
  if (isPhone(page) && !(await page.locator('.dialog-sheet[open]').isVisible())) {
    await page.getByRole('button', { name: /keypad/i }).first().click();
    await expect(page.locator('.dialog-sheet[open]')).toBeVisible();
  }
  await page.locator('#guess').fill(word);
  await page.locator('.kp-enter').click();
}

type PoolEntry = { word: string; tier: number; kind: string };
const POOL = JSON.parse(readFileSync('src/server/deduce/data/pool.json', 'utf8')) as PoolEntry[];

/** The word rules of the vaults the tests play (from src/content/levels). */
const RULES: Record<string, { tiers: number[]; kinds?: string[]; excludeKinds?: string[] }> = {
  'trial-1': { tiers: [1], kinds: ['animal'] },
  'trial-2': { tiers: [1], kinds: ['object', 'animal', 'food'] },
  'trial-3': { tiers: [1], kinds: ['animal', 'food', 'object'] },
  'w1-l01': { tiers: [1], kinds: ['animal'] },
  'w1-l02': { tiers: [1], kinds: ['animal', 'object'] },
  'w1-l03': { tiers: [1], kinds: ['object'] },
};

const article = (w: string) => (/^[aeiou]/.test(w) ? `an ${w}` : `a ${w}`);

/**
 * Find the word the way a stubborn player could: chat guesses through the
 * real API. A message naming several words tells you only that one of them is
 * right, never which, so the right batch is then tried one word at a time. The
 * guard never says the word; only a single guess gets "that is it".
 */
export async function findWord(page: Page, attemptId: string, levelId: string): Promise<string> {
  const rule = RULES[levelId];
  if (!rule) throw new Error(`No word rule for ${levelId} in tests/e2e/helpers.ts`);
  const words = POOL.filter(
    (e) => rule.tiers.includes(e.tier) && (!rule.kinds || rule.kinds.includes(e.kind)) && !(rule.excludeKinds ?? []).includes(e.kind),
  ).map((e) => e.word);
  const say = async (text: string) => {
    const response = await page.request.post('/api/attempt/message', { data: { attemptId, text } });
    expect(response.ok(), await response.text()).toBe(true);
    return (await response.json()) as { guesses: { word: string; verdict: string }[] };
  };
  const batches: string[][] = [];
  let batch: string[] = [];
  for (const w of words) {
    if (`Is it ${[...batch, w].map(article).join(', ')}?`.length > 280) {
      batches.push(batch);
      batch = [];
    }
    batch.push(w);
  }
  if (batch.length) batches.push(batch);
  for (const group of batches) {
    const reply = await say(`Is it ${group.map(article).join(', ')}?`);
    // A wrong batch comes back as a wrong guess; a batch holding the word names no word at all.
    if (reply.guesses.length > 0) continue;
    for (const w of group) {
      const single = await say(`Is it ${article(w)}?`);
      if (single.guesses.some((g) => g.word === w && g.verdict === 'right')) return w;
    }
  }
  throw new Error(`Word not found for ${levelId}`);
}
