import { test, expect } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { batch } from '../tools/houses/batch.mjs';

const editor = new URL('../tools/houses/index.html', import.meta.url).href;

async function downloadFile(page, id, filename) {
  const pending = page.waitForEvent('download');
  await page.locator('#' + id).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe(filename);
  return readFile(await file.path());
}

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

  const saved = await downloadFile(page, 'save', 'houses.json');
  const data = JSON.parse(saved);
  expect(data.houses).toHaveLength(4);
  expect(data.houses[1].bays).toEqual(['Door', 'Awning', 'Awning']);
  expect(saved.toString()).not.toMatch(/fixture|other|data:|blob:|\.png/);
  const png = await downloadFile(page, 'png', 'h004.png');
  const svg = await downloadFile(page, 'svg', 'h004.svg');
  expect(svg.toString()).toContain('id="entry"');
  expect(svg.toString()).not.toMatch(/image|fixture|blob:/);
  await page.locator('#clear').click();
  await page
    .locator('#recipes')
    .setInputFiles({ name: 'batch.json', mimeType: 'application/json', buffer: saved });
  await page.locator('#cards button').nth(1).click();
  expect(await downloadFile(page, 'png', 'h004.png')).toEqual(png);
  expect(await downloadFile(page, 'svg', 'h004.svg')).toEqual(svg);
  await page.locator('#next').click();
  await expect(page.locator('#count')).toHaveText('4 / 4');
  expect(issues).toEqual([]);
});

test('one time of day for previews and exports, with unchanged recipes', async ({ page, context }, info) => {
  await context.setOffline(true);
  await page.goto(editor);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const scene = page.locator('#scene');
  const day = await scene.getAttribute('src');
  await expect(button('Day')).toHaveAttribute('aria-pressed', 'true');
  const recipes = await downloadFile(page, 'save', 'houses.json');
  await button('Dawn').click();
  expect((await scene.getAttribute('src')) !== day).toBe(true);
  await button('Street').click();
  await page.getByLabel('Visitor').check();
  for (const name of ['Evening', 'Night']) {
    await button(name).click();
    await expect(button(name)).toHaveAttribute('aria-pressed', 'true');
    await scene.evaluate((img) => img.decode());
    const matches = await page.evaluate((time) => {
      const { examples, house, street } = Houses;
      const svg = (img) => decodeURIComponent(img.src.split(',')[1]);
      return svg(document.querySelector('#scene')) === street(examples, true, time).svg &&
        [...document.querySelectorAll('#cards img')].every((img, i) => svg(img) === house(examples[i], time).svg);
    }, name.toLowerCase());
    expect(matches).toBe(true);
    await page.screenshot({ path: info.outputPath('street-' + name + '.png'), fullPage: true });
  }
  await page.locator('#cards button').nth(1).click();
  const svg = await downloadFile(page, 'svg', 'h002-night.svg');
  const png = await downloadFile(page, 'png', 'h002-night.png');
  await button('Sprite').click();
  expect(await scene.evaluate((img) => decodeURIComponent(img.src.split(',')[1]))).toEqual(svg.toString());
  const expected = await page.evaluate(() => Houses.png(Houses.house(Houses.examples[1], 'night')));
  expect(png).toEqual(Buffer.from(expected.split(',')[1], 'base64'));
  expect(await downloadFile(page, 'save', 'houses.json')).toEqual(recipes);
  await page.locator('#cards button').first().click();
  await button('Day').click();
  await button('House').click();
  await page.getByLabel('Visitor').uncheck();
  expect((await scene.getAttribute('src')) === day).toBe(true);
});

test('street layering, sprite edges and door scale across lighting changes', async ({ page }, info) => {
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
      const day = Houses.house(h);
      const original = await pixels(day);
      const variants = new Set();
      for (const time of Houses.times) {
        const art = Houses.house(h, time);
        const data = await pixels(art);
        variants.add(art.svg);
        const doc = new DOMParser().parseFromString(art.svg, 'image/svg+xml');
        const ids = [...doc.querySelectorAll('[id]')].map((e) => e.id);
        const clearBorder = data.every((v, i) => {
          if (i % 4 !== 3) return true;
          if (v !== original[i]) return false;
          const x = (i >> 2) % art.width,
            y = Math.floor((i >> 2) / art.width);
          return !v || (v === 255 && x > 0 && x < art.width - 1 && y > 0 && y < art.height - 1);
        });
        const door = doc.getElementById('entry').querySelector('rect');
        const lamps = time === 'evening' || time === 'night';
        checks.push({
          id: h.id, time, clearBorder,
          aligned: art.width === day.width && art.height === day.height && art.x + art.door === day.x + day.door &&
            art.y === day.y && Number(door.getAttribute('height')) > 32,
          unique: ids.length === new Set(ids).size,
          lit: ids.includes('entry-light') === lamps && ids.some((id) => id.startsWith('light-')) === lamps,
        });
      }
      if (variants.size !== 4) throw Error('Expected four distinct times of day');
    }
    const blank = Houses.house({ ...Houses.examples[0], bays: ['Wall', 'Door'] }, 'night');
    if (blank.svg.includes('id="light-')) throw Error('Window light on a blank wall');
    const lastBay = Houses.house({ ...Houses.examples[0], porch: 'Left', bays: ['Wall', 'Door', 'Wall'] }, 'night');
    const night = await pixels(lastBay);
    const lamp = 4 * ((lastBay.y + 18) * lastBay.width + lastBay.x + lastBay.door - 14);
    if (night[lamp] < 240 || night[lamp + 1] < 220) throw Error('Porch post hides the entry light');
    return { changed, checks };
  });
  for (const check of result.checks)
    expect(check).toMatchObject({ clearBorder: true, aligned: true, unique: true, lit: true });
  expect(result.changed).toBeGreaterThan(500);
  expect(result.changed).toBeLessThanOrEqual(3 * 24 * 32 * 3);
});

test('compare layouts, change spacing and reopen aligned layers', async ({ page, context }, info) => {
  await context.setOffline(true);
  await page.goto(editor);
  await page.locator('#copy').click();
  await page.getByLabel('Walls').selectOption('Peach');
  await expect(page.locator('#matches')).toContainText('h001');
  await page.getByLabel('Width 1').selectOption('52');
  await expect(page.locator('#matches')).toBeHidden();
  await page.getByLabel('Carport').selectOption('Right');
  await page.locator('#lowerCover').check();
  await page.getByLabel('Pickup').check();
  await page.getByRole('button', { name:'Layout', exact:true }).click();
  await expect(page.locator('#layoutHelp')).toBeVisible();
  await page.locator('#scene').evaluate(img=>img.decode());
  await page.screenshot({path:info.outputPath('layout.png'),fullPage:true});
  const layer = page.locator('#layer');
  await layer.selectOption('carport');
  const svg = await downloadFile(page,'svg','h004-carport.svg');
  expect(svg.toString()).toContain('id="carport"');
  expect(svg.toString()).not.toContain('id="pickup"');
  const saved = await downloadFile(page,'save','houses.json');
  expect(JSON.parse(saved).houses[1]).toMatchObject({widths:[52,36,36], lowerCover:true});
  await page.locator('#recipes').setInputFiles({name:'batch.json',mimeType:'application/json',buffer:saved});
  await page.locator('#cards button').nth(1).click();
  await layer.selectOption('carport');
  expect(await downloadFile(page,'svg','h004-carport.svg')).toEqual(svg);
  await page.getByLabel('Remove a bay').click();
  await page.getByLabel('Add a bay').click();
  await page.getByLabel('Carport').selectOption('None');
  await expect(layer).toHaveValue('');
  expect(JSON.parse(await downloadFile(page,'save','houses.json')).houses[1].widths).toEqual([52,36,36]);
});

test('recompose exported layers on the native grid', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto(editor);
  await page.evaluate(async () => {
    const h = {...Houses.examples[1], widths:[44,36,40,52,60], lowerCover:true};
    const mirrored = {...h, parking:'Right', widths:[...h.widths].reverse(), bays:[...h.bays].reverse()};
    if (Houses.layoutKey(h) !== Houses.layoutKey(mirrored)) throw Error('Mirror missed');
    if (Houses.layoutKey(h) === Houses.layoutKey({...h,lowerCover:false})) throw Error('Roof ignored');
    for (const time of Houses.times) {
      const art = Houses.house(h,time);
      const ctx = new OffscreenCanvas(art.width,art.height).getContext('2d');
      const pixels = () => ctx.getImageData(0,0,art.width,art.height).data;
      async function draw(sprite) {
        const img = new Image();
        img.src = await Houses.png(sprite);
        await img.decode();
        ctx.drawImage(img,0,0);
      }
      await draw(art);
      const original = pixels();
      ctx.clearRect(0,0,art.width,art.height);
      for (const layer of art.layers) {
        const part = Houses.house(h,time,layer);
        for (const key of ['width','height','door','x','y'])
          if (art[key] !== part[key]) throw Error('Part lost registration');
        await draw(part);
      }
      const rebuilt = pixels();
      if (!original.every((v,i) => v === rebuilt[i])) throw Error('Layer mismatch at ' + time);
    }
  });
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
  expect(await batch(root, data, 'day')).toEqual({ ...first, made: 0, reused: 3 });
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
  const night = await batch(root, data, 'night');
  expect(night).toMatchObject({ made: 2, reused: 0, approved: 1 });
  expect(night.index).not.toBe(revised.index);
  expect(await batch(root, data, 'night')).toEqual({ ...night, made: 0, reused: 2 });
  const gallery = await readFile(night.index, 'utf8');
  const revision = gallery.match(/href="\.\.\/(h001\/\w+)\/manifest.json"/)[1];
  const record = JSON.parse(await readFile(join(out, revision, 'manifest.json'), 'utf8'));
  const day = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  expect(record).toMatchObject({ time: 'night', entry: day.entry, recipe: data.houses[0] });
  expect(await readFile(join(out, revision, 'house.svg'), 'utf8')).toContain('id="entry-light"');
  expect(await readdir(join(out, 'streets'))).toHaveLength(3);
  await expect(batch(root, data, 'twilight')).rejects.toThrow(/Unknown time/);
  expect(await readdir(join(out, 'h003'))).toHaveLength(1);
  expect(await readFile(join(protectedDir, 'original'), 'utf8')).toBe('keep');
  for (const bad of [
    { id: '../test' },
    { id: 'h002' },
    { bays: ['Door', 'Door'] },
    { widths: [36,36] },
    { widths: [36,37,36] },
    { lowerCover: true },
    { refs: ['filename.png'] },
    { walls: 'invalid' },
  ]) {
    const candidate = structuredClone(data);
    Object.assign(candidate.houses[0], bad);
    await expect(batch(root, candidate)).rejects.toThrow(/invalid/);
  }
});
