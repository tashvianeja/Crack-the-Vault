import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ask, findWord, guess, openFirstLevel, watchAttempts } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(summary, `axe on ${label}`).toEqual([]);
}

test('every screen passes axe-core WCAG 2.2 AA checks', async ({ page }) => {
  test.setTimeout(240_000);
  const attempt = watchAttempts(page);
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
  await ask(page, 'What is it made of?');
  await ask(page, 'Is it a teapot?');
  await scan(page, 'hack screen with clues');
  const word = await findWord(page, attempt(), 'w1-l01');

  await guess(page, word);
  await expect(page.locator('.dialog-vault[open]')).toBeVisible();
  await scan(page, 'vault open');

  for (const route of ['#/dossier', '#/settings', '#/about', '#/help', '#/map/2', '#/map/5']) {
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
