import { expect, test } from '@playwright/test';

test('cover to Kaplan, Holy Rosary and back', async ({ page }, testInfo) => {
  const issues: string[] = [];
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('console', (message) => {
    if (['warning', 'error'].includes(message.type())) issues.push(message.text());
  });
  await page.goto('/');
  await expect(page).toHaveURL('/');
  await expect(page).toHaveTitle('Poodoo Prairie · Kaplan, Louisiana');
  const cover = page.locator('#cover img');
  await expect(cover).toHaveAttribute('src', '/art/liberty-rice-mill.png');
  await expect(cover).toHaveJSProperty('naturalWidth', 1734);
  await expect(cover).toHaveJSProperty('naturalHeight', 907);
  await page.evaluate(() => document.fonts.ready);
  const capture = async (name: string) => {
    const banner = page.getByRole('banner');
    await expect(banner).toHaveText(/under construction/i);
    await expect(banner).toBeInViewport({ ratio: 1 });
    await expect(page.locator('vite-error-overlay')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(name + '.png') });
  };
  await capture('cover');
  await page.getByRole('button', { name: 'Explore map' }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByText('2.8 km across')).toBeVisible();
  // Sample an area inside the boundary, away from roads, on each side of the zoom.
  const isGreen = (x: number, y: number) => page.locator('canvas').evaluate((canvas, [x, y]) => {
    const [r, g, b] = (canvas as HTMLCanvasElement).getContext('2d')!.getImageData(x, y, 1, 1).data;
    return g > 120 && g > r && g > b;
  }, [x, y]);
  await expect.poll(() => isGreen(800, 51)).toBe(true);
  // The new west strip has orange roofs and roads, not empty padding.
  const westernPixels = await page.locator('canvas').evaluate(canvas => {
    const data = (canvas as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 340, 850).data;
    let roofs = 0, roads = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 221 && data[i + 1] === 143) roofs++;
      if (data[i] === 247 && data[i + 1] === 228) roads++;
    }
    return { roofs, roads };
  });
  expect(westernPixels.roofs).toBeGreaterThan(500);
  expect(westernPixels.roads).toBeGreaterThan(500);
  await capture('town');
  await page.getByRole('button', { name: 'Holy Rosary Cemetery' }).click();
  await expect(page.getByText('400 m across')).toBeVisible();
  await expect.poll(() => isGreen(240, 360)).toBe(true);
  await capture('cemetery');
  await page.getByRole('button', { name: 'Town map' }).click();
  await expect.poll(() => isGreen(800, 51)).toBe(true);
  await page.getByRole('button', { name: 'Back to title' }).click();
  await expect(page.getByRole('button', { name: 'Explore map' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Explore map' })).toBeFocused();
  expect(issues).toEqual([]);
});
