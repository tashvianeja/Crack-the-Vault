import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { isPhone, openFirstLevel } from './helpers';

async function noSideScroll(page: Page, label: string) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll, `${label}: page scrolls sideways`).toBeLessThanOrEqual(width + 1);
}

const routes = ['/', '/#/map', '/#/dossier', '/#/journal', '/#/settings', '/#/about', '/#/map/5'];

test('no sideways scrolling at the project size', async ({ page }) => {
  for (const route of routes) {
    await page.goto(route);
    await page.locator('#main h1, #main h2').first().waitFor();
    await noSideScroll(page, route);
  }
  await openFirstLevel(page);
  await noSideScroll(page, 'hack screen');
});

test('content reflows at 320 CSS pixels (400% zoom of 1280)', async ({ page }) => {
  test.skip(isPhone(page), 'Run once per engine at laptop size.');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of routes) {
    await page.goto(route);
    await page.locator('#main h1, #main h2').first().waitFor();
    await noSideScroll(page, `320px ${route}`);
  }
});

test('touch targets are at least 44 by 44 pixels on phones', async ({ page }) => {
  test.skip(!isPhone(page), 'Phones only.');
  const small: string[] = [];
  const check = async (label: string) => {
    const found = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')]
        .map((el) => {
          // A radio or checkbox is tapped through its label, so the label is the target.
          const input = el as HTMLInputElement;
          const target = el.tagName === 'INPUT' && ['radio', 'checkbox'].includes(input.type) ? (el.closest('label') ?? el) : el;
          return { el, w: target.offsetWidth, h: target.offsetHeight };
        })
        .filter(({ el, w, h }) => {
          const style = getComputedStyle(el);
          if (w === 0 || style.visibility === 'hidden' || el.closest('[hidden], .sr-only, .skip-link')) return false;
          // Layout size, not on-screen size, so an opening animation does not count. Wide fields only need the height.
          return h < 44 || (w < 44 && el.tagName !== 'INPUT');
        })
        .map(({ el, w, h }) => `${el.tagName.toLowerCase()}.${el.className} ${w}x${h}`),
    );
    small.push(...found.map((f) => `${label}: ${f}`));
  };
  for (const route of ['/', '/#/map', '/#/settings', '/#/dossier']) {
    await page.goto(route);
    await page.locator('#main h1, #main h2').first().waitFor();
    await check(route);
  }
  await openFirstLevel(page);
  await check('hack');
  expect(small).toEqual([]);
});

test.describe('size sweep', () => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 2560, height: 1080 },
    { width: 360, height: 780 },
  ]) {
    test(`${size.width}x${size.height}`, async ({ page }, info) => {
      test.skip(!info.project.name.startsWith('chromium-laptop'), 'Sweep runs once, in Chromium.');
      await page.setViewportSize(size);
      await openFirstLevel(page);
      await noSideScroll(page, `${size.width} hack`);
      await expect(page.locator('#message')).toBeInViewport();
      await page.screenshot({ path: `reports/sweep/hack-${size.width}x${size.height}.png` });
      await page.goto('/#/map');
      await page.locator('#main h1, #main h2').first().waitFor();
      await noSideScroll(page, `${size.width} map`);
      await page.screenshot({ path: `reports/sweep/map-${size.width}x${size.height}.png` });
    });
  }
});
