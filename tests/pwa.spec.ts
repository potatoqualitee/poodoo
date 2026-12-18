import { expect, test } from '@playwright/test';

test('Chromium accepts the app and the install button uses a prompt once', async ({ page, context }, testInfo) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const session = await context.newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);

  // Headless Chromium has no native installation dialog.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => { document.title = 'Prompt opened'; } });
    window.dispatchEvent(event);
  });
  const install = page.getByRole('button', { name: 'Install app' });
  await expect(install).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath('install.png') });
  await install.click();
  await expect(page).toHaveTitle('Prompt opened');
  await expect(install).toBeHidden();
});

test('a visit to the cover enables a fresh offline launch and both maps', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.close();
  await context.setOffline(true);
  const app = await context.newPage();
  const response = await app.goto('/');
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(app.locator('#cover img')).toHaveAttribute('src', '/art/liberty-rice-mill.png');
  await expect(app.locator('#cover img')).toHaveJSProperty('naturalWidth', 1734);
  await app.getByRole('button', { name: 'Explore map' }).click();
  await expect(app.locator('canvas')).toBeVisible();
  await expect(app.getByText('2.8 km across')).toBeVisible();
  await app.getByRole('button', { name: 'Holy Rosary Cemetery' }).click();
  await expect(app.getByText('400 m across')).toBeVisible();
  expect(await app.evaluate(async () => (await fetch('/generated/credits.txt')).text())).toContain('OpenStreetMap');
  await app.getByRole('button', { name: 'Back to title' }).click();
  await expect(app.getByRole('button', { name: 'Explore map' })).toBeVisible();
});
