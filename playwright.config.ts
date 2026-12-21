import { defineConfig, devices } from '@playwright/test';

/**
 * Cross-browser end-to-end tests (Section 12). Runs a production build on the
 * built-in mock guards, at phone and laptop sizes, in Chromium, Firefox,
 * WebKit (Safari's engine), the installed Google Chrome and Microsoft Edge.
 *
 *   npm run e2e                     build, then every project
 *   npx playwright test --project=webkit-phone
 */
const PORT = 3210;
const laptop = { width: 1366, height: 820 };
const phone = { width: 390, height: 844 };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['json', { outputFile: 'reports/e2e-results.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { AI_FORCE_MOCK: 'true', DISABLE_RATE_LIMITS: 'true', DAILY_MESSAGE_CAP: '100000' },
  },
  projects: [
    { name: 'chromium-laptop', use: { ...devices['Desktop Chrome'], viewport: laptop } },
    { name: 'chromium-phone', use: { ...devices['Pixel 7'] } },
    { name: 'firefox-laptop', use: { ...devices['Desktop Firefox'], viewport: laptop } },
    // Firefox has no mobile emulation in Playwright; a narrow touch viewport stands in.
    { name: 'firefox-phone', use: { browserName: 'firefox', viewport: phone, hasTouch: true } },
    { name: 'webkit-laptop', use: { ...devices['Desktop Safari'], viewport: laptop } },
    { name: 'webkit-phone', use: { ...devices['iPhone 14'] } },
    { name: 'chrome-laptop', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: laptop } },
    { name: 'chrome-phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'edge-laptop', use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: laptop } },
  ],
});
