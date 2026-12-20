import { expect, test } from '@playwright/test';

test('the web app manifest is complete', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/');
  const purposes = manifest.icons.map((i: { purpose?: string; sizes: string }) => `${i.sizes}:${i.purpose ?? 'any'}`);
  expect(purposes).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
});

test('the service worker installs and the app opens offline', async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium' || !info.project.name.includes('laptop'), 'Offline check runs in Chromium engines.');
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.locator('.title-screen')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.title-screen')).toBeVisible();
  await context.setOffline(false);
});
