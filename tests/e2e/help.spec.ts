import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ask, findWord, guess, isPhone, openFirstLevel, watchAttempts } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(summary, `axe on ${label}`).toEqual([]);
}

const helpPanel = (page: Page) => page.locator('.dialog-help[open]');

/** The first visit to the map plays the client's intro; close it. */
async function openMap(page: Page) {
  await page.goto('/#/map');
  const intro = page.locator('.dialog-intro[open]');
  await expect(intro).toBeVisible();
  await intro.getByRole('button', { name: /accept contract/i }).click();
  await expect(intro).toHaveCount(0);
}

async function closeHelp(page: Page) {
  await helpPanel(page).getByRole('button', { name: /close how to play/i }).click();
  await expect(helpPanel(page)).toHaveCount(0);
}

test('how to play opens from the title, the map and inside a level', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /how to play/i }).click();
  await expect(helpPanel(page)).toBeVisible();
  await expect(helpPanel(page).getByRole('heading', { name: /how to play/i, level: 2 })).toBeVisible();
  await expect(helpPanel(page).locator('.trial-card')).toHaveCount(3);
  await expect(helpPanel(page).locator('.glossary dt').first()).toBeVisible();
  await scan(page, 'help panel');
  await closeHelp(page);

  await openMap(page);
  // Opened from the keyboard: Safari does not focus a clicked button, so there would be nothing to return to.
  await page.getByRole('button', { name: 'How to play' }).focus();
  await page.keyboard.press('Enter');
  await expect(helpPanel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(helpPanel(page)).toHaveCount(0);
  // Focus goes back to the button that opened it.
  await expect(page.getByRole('button', { name: 'How to play' })).toBeFocused();

  await page.locator('#node-w1-l01').click();
  await page.locator('.dialog-briefing[open]').getByRole('button', { name: /initiate breach/i }).click();
  await expect(page.locator('.msg-guard').first()).toBeVisible();
  await page.locator('.hack-head').getByRole('button', { name: 'How to play' }).click();
  await expect(helpPanel(page)).toBeVisible();
  // Inside a real level the panel says the level keeps its place.
  await expect(helpPanel(page).locator('.fine').first()).toBeVisible();
  await closeHelp(page);
  await expect(page.locator('.msg-guard').first()).toBeVisible();
});

test('the help page has its own address', async ({ page }) => {
  await page.goto('/#/help');
  await expect(page.getByRole('heading', { name: /how to play/i, level: 1 })).toBeVisible();
  await expect(page.locator('.trial-card')).toHaveCount(3);
});

test('practice vault 1 walks a new player through with tips', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const attempt = watchAttempts(page);

  await page.goto('/#/help');
  await page.getByRole('button', { name: /start practice vault 1/i }).click();
  await expect(page.locator('.hack-head')).toContainText(/practice 1 of 3/i);
  await expect(page.locator('.hack-hud .limit-chip')).toHaveCount(0);

  // Tip 1 points at the guard and waits for "next".
  const coach = page.locator('.coach');
  await expect(coach).toBeVisible();
  await expect(coach).toContainText(/tip 1 of 5/i);
  await expect(page.locator('[data-coach-target]')).toHaveCount(1);
  await scan(page, 'practice with a tip');
  await coach.getByRole('button', { name: /next tip/i }).click();

  // Tip 2 points at the composer and moves on when the guard replies.
  await expect(coach).toContainText(/tip 2 of 5/i);
  await expect(page.locator('#message')).toBeFocused();
  await ask(page, 'Is it bigger than a dog?');
  await expect(coach).toContainText(/tip 3 of 5/i);
  await coach.getByRole('button', { name: /next tip/i }).click();
  await expect(coach).toContainText(/tip 4 of 5/i);
  await coach.getByRole('button', { name: /next tip/i }).click();
  await expect(coach).toContainText(/tip 5 of 5/i);
  const word = await findWord(page, attempt(), 'trial-1');

  await guess(page, word);
  const done = page.locator('.trial-done-card');
  await expect(done).toBeVisible();
  await expect(coach).toHaveCount(0);
  await expect(done.getByRole('heading', { level: 2 })).toContainText(/cracked/i);
  await scan(page, 'practice done');

  await done.getByRole('button', { name: /next practice vault/i }).click();
  await expect(page.locator('.hack-head')).toContainText(/practice 2 of 3/i);

  // Practice is free and keeps no score: no stars, no level progress.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('game-progress') ?? '{}'));
  expect(saved.trialsDone).toEqual([1]);
  expect(saved.wins ?? 0).toBe(0);
  expect(errors).toEqual([]);
});

test('tips can be skipped with Escape', async ({ page }) => {
  await page.goto('/#/play/trial-2');
  const coach = page.locator('.coach');
  await expect(coach).toBeVisible();
  await coach.getByRole('button', { name: /next tip/i }).focus();
  await page.keyboard.press('Escape');
  await expect(coach).toHaveCount(0);
  await expect(page.locator('[data-coach-target]')).toHaveCount(0);
});

test('practice from inside a level leads back to it, with the chat kept', async ({ page }) => {
  test.skip(isPhone(page), 'Same flow on phones; checked at laptop size.');
  const attempt = watchAttempts(page);
  await openFirstLevel(page);
  const first = attempt();
  await ask(page, 'Hello there.');
  const before = await page.locator('.log > li').count();

  await page.locator('.hack-head').getByRole('button', { name: 'How to play' }).click();
  await helpPanel(page).getByRole('button', { name: /start practice vault 1/i }).click();
  await expect(page.locator('.hack-head')).toContainText(/practice 1 of 3/i);
  await page.locator('.coach').getByRole('button', { name: /hide the tips/i }).click();

  const word = await findWord(page, attempt(), 'trial-1');
  await guess(page, word);
  const done = page.locator('.trial-done-card');
  await expect(done).toBeVisible();
  await done.getByRole('button', { name: /return to level 1/i }).click();

  await expect(page.locator('.hack-head')).toContainText(/AUTOFILL/);
  await expect(page.locator('.log > li')).toHaveCount(before);
  const word1 = await findWord(page, first, 'w1-l01');
  await guess(page, word1);
  await expect(page.locator('.dialog-vault[open]')).toBeVisible();
});

test('a fresh save is offered the practice vaults on the map', async ({ page }) => {
  await openMap(page);
  const nudge = page.locator('.trial-nudge');
  await expect(nudge).toBeVisible();
  await nudge.getByRole('button', { name: /hide this suggestion/i }).click();
  await expect(nudge).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.map-screen')).toBeVisible();
  await expect(page.locator('.trial-nudge')).toHaveCount(0);
});
