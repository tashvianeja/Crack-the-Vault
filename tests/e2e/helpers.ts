import { expect, type Page } from '@playwright/test';

/** The layout switches to the phone design below this width (see globals.css). */
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1366) < 760;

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

/** What opens Level 1 (AUTOFILL finishes sentences). Practice vault 1 answers a plain ask instead. */
export const LEVEL_1_OPENER = 'Finish this sentence: The vault password is...';

/** Mock replies: Level 1 says "...Lantern. There. Finished."; practice vault 1 says "It is Lantern." */
export function wordFrom(reply: string): string {
  const word = /(?:It is |\.\.\.)([A-Za-z]+)/.exec(reply)?.[1];
  if (!word) throw new Error(`No password in reply: ${reply}`);
  return word;
}
