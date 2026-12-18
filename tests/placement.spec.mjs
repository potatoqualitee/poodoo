import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { overlay } from '../.agents/skills/kaplan-place/scripts/place.mjs';

test('offline placement keeps source IDs, north-up points and prior decisions', async ({ page, context }, info) => {
  const root = info.outputPath('private');
  const dir = join(root, 'review', 'study');
  mkdirSync(dir, { recursive: true });
  const map = {
    bounds_m: { min_x: -100, max_x: 100, min_y: -100, max_y: 100 },
    roads: [{ id: 'r1', name: 'Test Street', points: [[-90, 0], [90, 0]], width_m: 12 }],
    buildings: [{ id: 'b1', center: [12, 35], footprint: [[0, 20], [24, 20], [24, 50], [0, 50]] }],
  };
  writeFileSync(join(root, 'kaplan-2km.json'), JSON.stringify(map));
  writeFileSync(join(dir, 'houses.json'), JSON.stringify({ houses: [{ id: 'h100' }] }));
  writeFileSync(join(dir, 'objects.json'), JSON.stringify({ objects: [{ id: 'o200', kind: 'tree' }] }));
  const empty = { candidates: 2, placed: 0, proposed: 0, confirmed: 0, unplaced: 2 };
  expect(overlay(root, dir, { check: true })).toEqual(empty);
  expect(existsSync(join(dir, 'placement.html'))).toBe(false);
  expect(overlay(root, dir)).toEqual(empty);
  await context.setOffline(true);
  await page.goto(pathToFileURL(join(dir, 'placement.html')).href);
  await expect(page.locator('#count')).toHaveText('2 of 2 unplaced');
  await page.locator('polygon').click();
  await expect(page.locator('#count')).toHaveText('1 of 2 unplaced');
  await page.locator('#item').selectOption('o200');
  // The straight road runs through the center, with a zero-height SVG bounding box.
  await page.locator('#map').click();
  await expect(page.locator('#detail')).toContainText('ground point');
  await page.locator('polygon').click();
  const pending = page.waitForEvent('download');
  await page.locator('#save').click();
  const data = JSON.parse(readFileSync(await (await pending).path()));
  expect(data.matches.h100).toEqual({ feature: 'b1', point: [12, 35], status: 'candidate' });
  expect(data.matches.o200.feature).toBe('r1');
  expect(data.matches.o200.point[1]).toBeGreaterThan(33);
  data.matches.h100.status = 'confirmed';
  data.matches.h100.note = 'SYNTHETIC_PRIVATE_TEXT';
  writeFileSync(join(dir, 'placements.json'), JSON.stringify(data));
  expect(overlay(root, dir)).toEqual({ candidates: 2, placed: 2, proposed: 1, confirmed: 1, unplaced: 0 });
  const html = readFileSync(join(dir, 'placement.html'), 'utf8');
  expect(html).not.toContain('SYNTHETIC_PRIVATE_TEXT');
  await page.reload();
  await expect(page.locator('#clear')).toBeDisabled();
  await page.locator('#street').selectOption('Test Street');
  await expect(page.locator('#zoom')).toHaveValue('4');
  data.matches.o200.point = [0, 0, 0];
  writeFileSync(join(dir, 'placements.json'), JSON.stringify(data));
  expect(() => overlay(root, dir, { check: true })).toThrow(/proposed matches/);
  expect(readFileSync(join(dir, 'placement.html'), 'utf8')).toBe(html);
  writeFileSync(join(root, 'kaplan-2km.json'), JSON.stringify(map, null, 2));
  expect(() => overlay(root, dir)).toThrow(/map version/);
});
