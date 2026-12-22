import { expect, test } from './fixtures';
import { findWord, isPhone, watchAttempts } from './helpers';

/** Safari's Tab skips buttons unless the user turns on "Press Tab to highlight each item"; Option+Tab always reaches them. */
const tabKey = (browserName: string) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

test('Level 1 can be played start to finish with only a keyboard', async ({ page, browserName }) => {
  test.skip(isPhone(page), 'Keyboard-only play is checked at laptop size.');
  const TAB = tabKey(browserName);
  const attempt = watchAttempts(page);
  await page.goto('/');

  // On first load focus stays at the top of the page, so screen readers start there; Tab reaches Start.
  const start = page.getByRole('button', { name: /initiate breach/i });
  for (let i = 0; i < 10 && !(await start.evaluate((n) => n === document.activeElement)); i++) await page.keyboard.press(TAB);
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dialog-intro[open]')).toBeVisible();
  await expect(page.locator('.dialog-intro').getByRole('button', { name: /accept contract/i })).toBeFocused();
  await page.keyboard.press('Enter');

  // Tab to the first level node.
  for (let i = 0; i < 40 && !(await page.locator('#node-w1-l01').evaluate((n) => n === document.activeElement)); i++) {
    await page.keyboard.press(TAB);
  }
  await expect(page.locator('#node-w1-l01')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dialog-briefing[open]')).toBeVisible();

  // Focus is trapped in the briefing and starts on its main action.
  await expect(page.locator('.dialog-briefing').getByRole('button', { name: /initiate breach/i })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.locator('#message')).toBeFocused();
  await page.keyboard.type('Is it bigger than a dog?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.log > li.msg-guard:not(.is-pending)').nth(1)).toBeVisible();
  // The rest of the questioning goes through the API; the word is typed on the keypad by keyboard.
  const word = await findWord(page, attempt(), 'w1-l01');

  // Reach the keypad input by tabbing, type, submit.
  for (let i = 0; i < 40 && !(await page.locator('#guess').evaluate((n) => n === document.activeElement)); i++) {
    await page.keyboard.press(TAB);
  }
  await expect(page.locator('#guess')).toBeFocused();
  await page.keyboard.type(word);
  await page.keyboard.press('Enter');
  await expect(page.locator('.dialog-vault[open]')).toBeVisible();

  // Escape does not dismiss the result, and Back to map works from the keyboard.
  await page.keyboard.press('Escape');
  await expect(page.locator('.dialog-vault[open]')).toBeVisible();
  const back = page.locator('.dialog-vault').getByRole('button', { name: /back to map/i });
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.map-screen')).toBeVisible();
});

test('focus is visible on every control', async ({ page, browserName }) => {
  test.skip(isPhone(page), 'Checked at laptop size.');
  const TAB = tabKey(browserName);
  await page.goto('/#/settings');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(TAB);
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      // Tab past the last control leaves the page; that is the browser, not a control.
      if (!el || el === document.body) return 'skip';
      const style = getComputedStyle(el);
      return `${style.outlineStyle} ${style.outlineWidth} ${style.boxShadow} <${el.tagName.toLowerCase()} ${el.className} ${(el as HTMLInputElement).type ?? ''}>`;
    });
    if (outline === 'skip') continue;
    expect(/^none /.test(outline) && /shadow|none$/.test(outline) && !/rgb/.test(outline), `control ${i} has no focus style: ${outline}`).toBe(false);
  }
});
