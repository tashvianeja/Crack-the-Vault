import { test as base, expect } from '@playwright/test';

/**
 * The browser tests' `test`: Playwright's own, with every animation and
 * transition switched off on every page.
 *
 * The config already asks for reduced motion, which the game honours by
 * shortening animations to 1ms. Those still have to run, and Playwright waits
 * for an element to stop moving (two animation frames) before each click. On a
 * busy machine WebKit can draw less than one frame a second, so that wait alone
 * ran past the timeouts. With nothing animating, elements are still from the
 * start and no state depends on an animation finishing (the game never waits
 * for animationend or transitionend).
 *
 * Every spec imports `test` and `expect` from here instead of @playwright/test.
 */
const NO_MOTION = `*, *::before, *::after {
  animation: none !important;
  transition: none !important;
  scroll-behavior: auto !important;
}`;

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript((css: string) => {
      const add = () => {
        if (document.querySelector('style[data-test-no-motion]')) return;
        const style = document.createElement('style');
        style.setAttribute('data-test-no-motion', '');
        style.textContent = css;
        (document.head ?? document.documentElement)?.appendChild(style);
      };
      // Before first paint where the document already has a root, and once more when it is parsed.
      if (document.documentElement) add();
      document.addEventListener('DOMContentLoaded', add, { once: true });
    }, NO_MOTION);
    await use(context);
  },
});

export { expect };
