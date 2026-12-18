import { test, expect } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { batch } from '../tools/houses/batch.mjs';

const editor = new URL('../tools/houses/index.html', import.meta.url).href;

test('edit and reload offline, keeping photo views out of exports', async ({ page, context }, info) => {
  const issues = [];
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) issues.push('Unexpected network request');
  });
  await context.setOffline(true);
  await page.goto(editor);
  const scene = page.locator('#scene');
  await scene.evaluate((img) => img.decode());
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('houses.png'), fullPage: true });
  await page.locator('#copy').click();
  await page.getByLabel('Bay 1').selectOption('Door');
  await expect(page.getByLabel('Bay 3')).toHaveValue('Awning');
  await page.getByLabel('Carport').selectOption('Right');
  await page.getByLabel('Pickup').check();
  await page.getByLabel('Carport').selectOption('None');
  await expect(page.getByLabel('Pickup')).not.toBeChecked();
  const synthetic = await scene.screenshot();
  const photo = { name: 'fixture.png', mimeType: 'image/png', buffer: synthetic };
  await page.locator('summary').click();
  await page.locator('#photos').setInputFiles([photo, { ...photo, name: 'other.png' }]);
  await page.locator('#nextPhoto').click();
  await expect(page.locator('#photoCount')).toHaveText('2 / 2');
  await page.locator('#photo').evaluate((img) => img.decode());
  await page.locator('#cards button').first().click();
  await expect(page.locator('#reference')).toBeHidden();
  await page.locator('#cards button').nth(1).click();
  await expect(page.locator('#reference')).toBeVisible();

  const download = async (id) => {
    const pending = page.waitForEvent('download');
    await page.locator('#' + id).click();
    return readFile(await (await pending).path());
  };
  const saved = await download('save');
  const data = JSON.parse(saved);
  expect(data.houses).toHaveLength(4);
  expect(data.houses[1].bays).toEqual(['Door', 'Awning', 'Awning']);
  expect(saved.toString()).not.toMatch(/fixture|other|data:|blob:|\.png/);
  const png = await download('png');
  const svg = await download('svg');
  expect(svg.toString()).toContain('id="entry"');
  expect(svg.toString()).not.toMatch(/image|fixture|blob:/);
  await page.locator('#clear').click();
  await page
    .locator('#recipes')
    .setInputFiles({ name: 'batch.json', mimeType: 'application/json', buffer: saved });
  await page.locator('#cards button').nth(1).click();
  expect(await download('png')).toEqual(png);
  expect(await download('svg')).toEqual(svg);
  await page.locator('#next').click();
  await expect(page.locator('#count')).toHaveText('4 / 4');
  expect(issues).toEqual([]);
});

test('street layering, sprite edges and door scale', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto(editor);
  await page.getByRole('button', { name: 'Street', exact: true }).click();
  await page.getByLabel('Visitor').check();
  await page.locator('#scene').evaluate((img) => img.decode());
  await page.locator('#stage').screenshot({ path: info.outputPath('street.png') });
  const result = await page.evaluate(async () => {
    async function pixels(art) {
      const img = new Image();
      img.src = await Houses.png(art);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = art.width;
      canvas.height = art.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }
    const a = await pixels(Houses.street(Houses.examples));
    const b = await pixels(Houses.street(Houses.examples, true));
    const changed = a.filter((value, i) => value !== b[i]).length;
    const checks = [];
    for (const h of Houses.examples) {
      const art = Houses.house(h);
      const data = await pixels(art);
      const doc = new DOMParser().parseFromString(art.svg, 'image/svg+xml');
      const ids = [...doc.querySelectorAll('[id]')].map((e) => e.id);
      const clearBorder = data.every((v, i) => {
        if (i % 4 !== 3 || !v) return true;
        const x = (i >> 2) % art.width,
          y = Math.floor((i >> 2) / art.width);
        return v === 255 && x > 0 && x < art.width - 1 && y > 0 && y < art.height - 1;
      });
      const door = doc.getElementById('entry').querySelector('rect');
      checks.push(
        clearBorder && ids.length === new Set(ids).size && Number(door.getAttribute('height')) > 32,
      );
    }
    return { changed, checks };
  });
  expect(result.checks).toEqual([true, true, true]);
  expect(result.changed).toBeGreaterThan(500);
  expect(result.changed).toBeLessThanOrEqual(3 * 24 * 32 * 3);
});

test('batch reuses files, isolates edits, validates inputs and skips approvals', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const root = info.outputPath('factory');
  const out = join(root, 'generated-assets', 'houses-v01');
  await page.goto(editor);
  const data = await page.evaluate(() => ({ version: 1, houses: Houses.examples }));
  data.houses[0].refs = ['p001', 'p002'];
  const first = await batch(root, data);
  expect(first).toMatchObject({ made: 3, reused: 0 });
  expect(await batch(root, data)).toEqual({ ...first, made: 0, reused: 3 });
  const folder = join(out, 'h001', (await readdir(join(out, 'h001')))[0]);
  const original = await readFile(join(folder, 'house.svg'));
  const protectedDir = join(root, 'approved-assets', 'houses', 'h003');
  await mkdir(protectedDir, { recursive: true });
  await writeFile(join(protectedDir, 'original'), 'keep');
  data.houses[0].accent = 'Marine';
  data.houses[2].walls = 'Sky';
  const revised = await batch(root, data);
  expect(revised).toMatchObject({ made: 1, reused: 1, approved: 1 });
  expect(await readFile(revised.index, 'utf8')).not.toContain('h003');
  expect(await readFile(join(folder, 'house.svg'))).toEqual(original);
  expect(await readdir(join(out, 'h001'))).toHaveLength(2);
  expect(await readdir(join(out, 'h003'))).toHaveLength(1);
  expect(await readFile(join(protectedDir, 'original'), 'utf8')).toBe('keep');
  for (const bad of [
    { id: '../test' },
    { id: 'h002' },
    { bays: ['Door', 'Door'] },
    { refs: ['filename.png'] },
    { walls: 'invalid' },
  ]) {
    const candidate = structuredClone(data);
    Object.assign(candidate.houses[0], bad);
    await expect(batch(root, candidate)).rejects.toThrow(/invalid/);
  }
});
