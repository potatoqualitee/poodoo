import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { exists, generate } from '../../../../tools/houses/batch.mjs';

const digest = (data) => createHash('sha256').update(data).digest('hex');
const hex = (color) => typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color);
const pair = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger);

// Keep private recipes declarative. Only validated group names and paint
// colors enter SVG. Scenes can reference finished objects, never other scenes.
export function validateObjects(objects, houses) {
  const ids = new Set(houses.map((h) => h.id));
  for (const [i, item] of objects.entries()) {
    function check(ok, field) {
      if (!ok) throw Error('Street object ' + (i + 1) + ' has an invalid ' + field + '.');
    }
    check(typeof item?.id === 'string' && /^o\d{3,8}$/.test(item.id) && !ids.has(item.id), 'or duplicate ID');
    ids.add(item.id);
    check(typeof item.kind === 'string' && /^[a-z][a-z-]{0,39}$/.test(item.kind), 'kind');
    check(pair(item.size) && item.size.every((v) => v > 0 && v <= 2048), 'size');
    check(pair(item.anchor) && item.anchor.every((v, j) => v >= 0 && v <= item.size[j]), 'anchor');
    const palette = item.palette;
    check(palette && typeof palette === 'object' && !Array.isArray(palette), 'palette');
    for (const color of Object.values(palette))
      check(hex(color) || (Array.isArray(color) && color.length === 4 && color.every(hex)), 'color');
    const names = new Set();
    check(Array.isArray(item.layers) && item.layers.length, 'layer list');
    for (const layer of item.layers) {
      check(typeof layer?.name === 'string' && /^[a-z][a-z0-9-]*$/.test(layer.name) && !names.has(layer.name), 'layer name');
      names.add(layer.name);
      check(Array.isArray(layer.rects) && layer.rects.length, 'rectangle list');
      for (const rect of layer.rects) {
        check(Array.isArray(rect) && rect.length === 5 && rect.slice(0, 4).every(Number.isInteger), 'rectangle');
        const [x, y, w, h, key] = rect;
        check(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= item.size[0] && y + h <= item.size[1], 'extent');
        check(typeof key === 'string' && Object.hasOwn(palette, key), 'paint key');
      }
    }
    if (item.kind === 'scene') {
      check(Array.isArray(item.place) && item.place.length, 'placement list');
      for (const p of item.place)
        check(Array.isArray(p) && ids.has(p[0]) && pair(p.slice(1)), 'placement or drawing order');
      ids.delete(item.id);
    } else check(item.place === undefined, 'nested placement');
  }
  if (new Set(objects.map((item) => item.id)).size !== objects.length)
    throw Error('Street object list has duplicate IDs.');
}

// Runs in offline Chromium, using the house renderer's grid and light.
async function drawObject({ recipe, time }) {
  function draw(item) {
    const d = Houses.drawing(time);
    const [width, height] = item.size;
    for (const layer of item.layers) {
      d.group(layer.name, () => {
        for (const [x, y, w, h, key] of layer.rects) {
          const color = item.palette[key];
          if (Array.isArray(color)) d.paint(x, y, w, h, color[Houses.times.indexOf(time)]);
          else d.rect(x, y, w, h, color.toLowerCase());
        }
      });
    }
    for (const [i, [id, x, y]] of (item.place ?? []).entries()) {
      const child = recipe.parts[id];
      const art = id.startsWith('h') ? Houses.house(child, time) : draw(child);
      const [ax, ay] = art.anchor ?? [art.x + art.door, art.y + 47];
      d.place(art, x - ax, y - ay, id + '-' + i);
    }
    return { svg: d.svg(width, height), width, height, anchor: item.anchor };
  }
  const art = draw(recipe);
  return { ...art, data: await Houses.png(art) };
}

export async function renderObjects(root, objects, houses, times) {
  const out = join(root, 'generated-assets', 'street-objects-v01');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    const source = new URL('../../../../tools/houses/houses.js', import.meta.url);
    const code = (await readFile(source, 'utf8')).replaceAll('\r\n', '\n');
    await page.addScriptTag({ content: code });
    const renderer = digest(code + drawObject.toString().replaceAll('\r\n', '\n') + browser.version());
    const parts = new Map(houses.map((h) => [h.id, h]));
    const files = new Map();
    async function variant(item) {
      const ids = (item.place ?? []).map(([id]) => id);
      const recipe = item.place ? { ...item, parts: Object.fromEntries(ids.map((id) => [id, parts.get(id)])) } : item;
      const bases = [];
      for (const time of times) {
        const key = digest(renderer + time + JSON.stringify(recipe)).slice(0, 16);
        const folder = join(out, item.id, key);
        await generate(page, folder, recipe, renderer, time, drawObject, 'object');
        bases.push(join(folder, 'object'));
      }
      return bases;
    }
    for (const item of objects) {
      if (await exists(join(root, 'approved-assets', 'objects', item.id))) continue;
      const ids = (item.place ?? []).map(([id]) => id);
      if (ids.some((id) => !parts.has(id))) continue;
      const bases = await variant(item);
      // Recompose in the original depth order so a sign can sit behind a parked car.
      const plain = item.place?.filter(([id]) => parts.get(id).kind !== 'street-sign');
      const unsigned = plain && plain.length !== ids.length ? await variant({ ...item, place: plain }) : null;
      files.set(item.id, { bases, unsigned });
      if (!ids.length) parts.set(item.id, item);
    }
    return files;
  } finally {
    await browser.close();
  }
}
