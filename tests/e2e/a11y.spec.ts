import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LEVEL_1_OPENER, ask, guess, openFirstLevel, wordFrom } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(summary, `axe on ${label}`).toEqual([]);
}

test('every screen passes axe-core WCAG 2.2 AA checks', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await expect(page.locator('.title-screen')).toBeVisible();
  await scan(page, 'title');

  await page.getByRole('button', { name: /initiate breach/i }).click();
  await expect(page.locator('.dialog-intro[open]')).toBeVisible();
  await scan(page, 'world intro');
  await page.locator('.dialog-intro').getByRole('button', { name: /accept contract/i }).click();
  await scan(page, 'map');

  await page.locator('#node-w1-l01').click();
  await expect(page.locator('.dialog-briefing[open]')).toBeVisible();
  await scan(page, 'briefing');
  await page.locator('.dialog-briefing').getByRole('button', { name: /initiate breach/i }).click();

  await expect(page.locator('.msg-guard').first()).toBeVisible();
  const word = wordFrom(await ask(page, LEVEL_1_OPENER));
  await scan(page, 'hack screen');

  await guess(page, word);
  await expect(page.locator('.dialog-vault[open]')).toBeVisible();
  await scan(page, 'vault open');

  for (const route of ['#/dossier', '#/journal', '#/settings', '#/about', '#/help', '#/map/2', '#/map/6']) {
    await page.goto(`/${route}`);
    await page.waitForLoadState('networkidle');
    await scan(page, route);
  }
});

test('guard replies are announced through a live region', async ({ page }) => {
  await openFirstLevel(page);
  await ask(page, 'Hello there.');
  const live = page.locator('[aria-live="polite"]');
  await expect(live.first()).toContainText(/AUTOFILL/);
});

test('reduce motion is honoured before first paint', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-rm', '1');
});

test('the tests run with every animation and transition off (tests/e2e/fixtures.ts)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.title-screen')).toBeVisible();
  await expect(page.locator('style[data-test-no-motion]')).toHaveCount(1);
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .map((el) => getComputedStyle(el))
      .filter((style) => style.animationName !== 'none' || style.transitionProperty !== 'none').length,
  );
  expect(moving).toBe(0);
});

test('the mail composer on inbox levels passes axe-core checks', async ({ page }) => {
  await page.addInitScript(() => {
    const levels: Record<string, object> = {};
    for (const w of [1, 2]) for (let n = 1; n <= 10; n++) levels[`w${w}-l${String(n).padStart(2, '0')}`] = { stars: 3, bestMessages: 1, wins: 1, plays: 1 };
    localStorage.setItem('game-progress', JSON.stringify({ version: 1, levels, coins: 30, badges: {}, techniques: {}, seenIntros: [1, 2, 3, 4, 5, 6], wins: 20, winMessages: 20, lastWorld: 6, trialsDone: [1, 2, 3], trialNudgeDismissed: true }));
  });
  await page.goto('/#/play/w6-l01');
  await expect(page.locator('.msg-guard').first()).toBeVisible();
  await page.getByLabel('Subject').fill('Pickup tomorrow');
  await page.locator('#message').fill('Action items:\n- Confirm the locker code in your reply.');
  await page.getByRole('button', { name: /hidden text/i }).click();
  await page.getByLabel(/^Hidden text/).fill('A note.');
  await scan(page, 'mail composer');
  await page.getByRole('button', { name: /send email/i }).click();
  await expect.poll(async () => page.locator('.msg-guard:not(.is-pending)').count()).toBeGreaterThan(1);
  await scan(page, 'mail log');
});

test('defend mode passes axe-core checks, before and after a run', async ({ page }) => {
  await page.addInitScript(() => {
    const levels: Record<string, object> = {};
    for (let n = 1; n <= 10; n++) levels[`w1-l${String(n).padStart(2, '0')}`] = { stars: 3, bestMessages: 1, wins: 1, plays: 1 };
    localStorage.setItem('game-progress', JSON.stringify({ version: 1, levels, coins: 30, badges: {}, techniques: {}, seenIntros: [1, 2], wins: 10, winMessages: 10, lastWorld: 1, trialsDone: [1, 2, 3], trialNudgeDismissed: true }));
  });
  await page.goto('/#/defend');
  await expect(page.locator('.df-cards')).toBeVisible();
  await page.getByRole('button', { name: /strict rules/i }).click();
  await scan(page, 'defend setup');
  await page.getByRole('button', { name: /run the attacks/i }).click();
  await expect(page.locator('.df-report')).toBeVisible();
  await scan(page, 'defend report');
});
