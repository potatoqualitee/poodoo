import { expect, test, type Page } from '@playwright/test';
import { canStand } from '../game/src/collision';
import grid from '../world/generated/holy-rosary-tiles.json' with { type: 'json' };

test('collision checks the full footprint against boundaries and obstacles', () => {
  expect(canStand(grid, grid.spawn[0] + .5, grid.spawn[1] + .5)).toBe(true);
  expect(canStand(grid, -.1, 0)).toBe(false);
  const row = grid.obstacles.findIndex(line => line.includes(1));
  const col = grid.obstacles[row].indexOf(1);
  expect(canStand(grid, col + .5, row + .5)).toBe(false);
  const example = { width: 3, height: 2, terrain: [[1, 1, 1], [1, 1, 1]], obstacles: [[0, 0, 1], [0, 0, 0]] };
  expect(canStand(example, 1.79, .5)).toBe(false);
  expect(canStand(example, 1.5, .5)).toBe(true);
});

async function openWalk(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore map' }).click();
  await page.getByRole('button', { name: 'Walk Holy Rosary' }).click();
  await page.evaluate(() => document.fonts.ready);
  // Check before element screenshots and input actions can scroll the page.
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeInViewport({ ratio: 1 });
  for (const direction of ['north', 'west', 'south', 'east']) {
    const button = page.getByRole('button', { name: 'Walk ' + direction });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(await button.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  return canvas;
}

test('walking fits smaller screens in both orientations', async ({ page }, testInfo) => {
  const sizes = testInfo.project.name === 'mobile'
    ? [[320, 568], [568, 320], [375, 667], [667, 375]]
    : [[1024, 768], [768, 1024]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await openWalk(page);
    await page.screenshot({ path: testInfo.outputPath(`walking-${width}x${height}.png`) });
  }
});

test('walk controls move the camera and release cleanly', async ({ page }, testInfo) => {
  const canvas = await openWalk(page);
  await page.screenshot({ path: testInfo.outputPath('walking-initial.png') });
  await page.waitForTimeout(250);
  const start = await canvas.screenshot();
  const pixels = () => canvas.evaluate(el => Array.from((el as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 320, 320).data));
  const startPixels = await pixels();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(100);
  const moved = await canvas.screenshot();
  const movedPixels = await pixels();
  expect(moved.equals(start)).toBe(false);
  await page.waitForTimeout(250);
  expect((await canvas.screenshot()).equals(moved)).toBe(true);
  const right = page.getByRole('button', { name: 'Walk east' });
  const box = (await right.boundingBox())!;
  if (testInfo.project.name === 'mobile') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await page.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
  }
  await page.waitForTimeout(100);
  expect((await canvas.screenshot()).equals(moved)).toBe(false);
  const returnedPixels = await pixels();
  const differences = (a: number[], b: number[]) => a.reduce((count, value, i) => count + Number(value !== b[i]), 0);
  expect(differences(startPixels, returnedPixels)).toBeLessThan(differences(startPixels, movedPixels));
  await page.screenshot({ path: testInfo.outputPath('walking.png') });
  await page.getByRole('button', { name: 'Town map' }).click();
  await expect(page.getByText('2.8 km across')).toBeVisible();
  await page.getByRole('button', { name: 'Back to title' }).click();
  await expect(page.getByRole('button', { name: 'Explore map' })).toBeVisible();
});
