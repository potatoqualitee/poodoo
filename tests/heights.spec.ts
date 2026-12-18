import { expect, test } from '@playwright/test';

test('walk from the yard to the front step, then switch walks and return', async ({ page }, info) => {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore map' }).click();
  const heights = page.getByRole('button', { name: 'Coastal Heights' });
  await heights.click();
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toHaveAccessibleName(/Coastal Heights.*Buick/);
  await expect(canvas).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Walk south' })).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(now + 60000);
  await page.clock.runFor(250);
  const frame = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const yard = await frame();
  await info.attach('Coastal Heights', { body: Buffer.from(yard.split(',')[1], 'base64'), contentType: 'image/png' });

  // Move 18 native pixels left to line up with the door, then walk north.
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(375);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowUp');
  await page.clock.runFor(1700);
  const step = await frame();
  expect(step === yard).toBe(false);
  await page.clock.runFor(300);
  expect(await frame() === step).toBe(true);
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Walk Holy Rosary' }).click();
  await page.clock.runFor(50);
  await expect(canvas).toHaveAttribute('width', '320');
  await expect(canvas).toHaveAccessibleName(/Holy Rosary/);
  await heights.click();
  await page.clock.runFor(50);
  expect(await frame() === step).toBe(true);
  await page.getByRole('button', { name: 'Town map' }).click();
  await expect(canvas).toBeHidden();
  await expect(page.getByText('2.8 km across')).toBeVisible();
});
