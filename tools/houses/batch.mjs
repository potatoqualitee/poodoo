import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const source = new URL('./houses.js', import.meta.url);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const fromPng = (data) => Buffer.from(data.split(',')[1], 'base64');

async function exists(path) {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

// Reuse completed files, fill holes on retry and never overwrite a local edit.
async function save(path, data) {
  try {
    await writeFile(path, data, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (sha(await readFile(path)) !== sha(data)) {
      throw Error(
        'A candidate file differs from its expected contents. Preserve the edit and move that version aside.',
      );
    }
  }
}

async function generate(page, folder, h, renderer) {
  const record = join(folder, 'manifest.json');
  if (await exists(record)) {
    const saved = JSON.parse(await readFile(record, 'utf8'));
    if (
      saved.renderer === renderer &&
      JSON.stringify(saved.recipe) === JSON.stringify(h) &&
      (await exists(join(folder, 'house.svg'))) &&
      (await exists(join(folder, 'house.png'))) &&
      saved.svg === sha(await readFile(join(folder, 'house.svg'))) &&
      saved.png === sha(await readFile(join(folder, 'house.png')))
    )
      return false;
  }
  const { svg, data, width, height, entry } = await page.evaluate(async (recipe) => {
    const art = Houses.house(recipe);
    return {
      svg: art.svg,
      data: await Houses.png(art),
      width: art.width,
      height: art.height,
      entry: [art.x + art.door, art.y + 47],
    };
  }, h);
  const png = fromPng(data);
  const manifest = { version: 1, renderer, recipe: h, width, height, entry, svg: sha(svg), png: sha(png) };
  await mkdir(folder, { recursive: true });
  await save(join(folder, 'house.svg'), svg);
  await save(join(folder, 'house.png'), png);
  await save(record, JSON.stringify(manifest, null, 2) + '\n');
  return true;
}

async function gallery(page, out, items) {
  const key = (entries) => sha(JSON.stringify(entries.map((item) => item.path))).slice(0, 16);
  const name = 'batch-' + key(items);
  const folder = join(out, name);
  await mkdir(folder, { recursive: true });
  await mkdir(join(out, 'streets'), { recursive: true });
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const group = items.slice(i, i + 3);
    // Keep an unchanged row across collections even when a different house gets a revision.
    const image = 'streets/' + key(group) + '.png';
    if (!(await exists(join(out, image)))) {
      const data = await page.evaluate(
        (houses) => Houses.png(Houses.street(houses), 2),
        group.map((item) => item.h),
      );
      await save(join(out, image), fromPng(data));
    }
    const links = group.map(
      ({ h, path }) => `<span><b>${h.id}</b>
      <a href="../${path}/house.svg">SVG</a> <a href="../${path}/house.png">PNG</a>
      <a href="../${path}/manifest.json">Record</a></span>`,
    );
    rows.push(`<figure><img loading="lazy" src="../${image}" alt="Houses ${group.map((o) => o.h.id).join(', ')}">
      <figcaption>${links.join('')}</figcaption></figure>`);
  }
  await save(
    join(folder, 'index.html'),
    `<!doctype html><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>House studies</title>
    <style>body{max-width:84rem;margin:auto;padding:2vw;background:#f8f3e7;color:#22283f;font:16px system-ui}
    figure{margin:2em 0}img{display:block;max-width:100%;image-rendering:pixelated;margin:auto}
    figcaption{display:flex;flex-wrap:wrap;justify-content:space-around;gap:12px;padding:12px;background:white}
    a{color:#235e53;padding:4px}</style>
    <h1>House studies</h1><p>Pending review · ${items.length} houses · Grouped for comparison</p>${rows.join('\n')}`,
  );
  return join(folder, 'index.html');
}

export async function batch(root, input) {
  const out = join(root, 'generated-assets', 'houses-v01');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    const code = (await readFile(source, 'utf8')).replaceAll('\r\n', '\n');
    await page.addScriptTag({ content: code });
    const renderer = sha(code + browser.version());
    const recipes = await page.evaluate(
      (data) => Houses.validate(data ?? { version: 1, houses: Houses.examples }),
      input,
    );
    let made = 0,
      approved = 0;
    const items = [];
    for (const h of recipes) {
      if (await exists(join(root, 'approved-assets', 'houses', h.id))) {
        approved++;
        continue;
      }
      const key = sha(renderer + JSON.stringify(h)).slice(0, 16);
      const path = h.id + '/' + key;
      if (await generate(page, join(out, path), h, renderer)) made++;
      items.push({ h, path });
    }
    const index = items.length ? await gallery(page, out, items) : null;
    return { made, reused: items.length - made, approved, index };
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  let input;
  if (process.argv.length > 2) {
    try {
      input = JSON.parse(await readFile(process.argv[2], 'utf8'));
      if (!input) throw Error();
    } catch {
      console.error('Cannot read the recipe collection. Check the local path and JSON syntax.');
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) {
    try {
      const { made, reused, approved, index } = await batch(root, input);
      console.log(`${made} created, ${reused} reused, ${approved} approved and skipped.`);
      if (index) console.log(relative(root, index));
    } catch (error) {
      const detail = error.message.match(
        /House \d+ has an invalid [^\n]+|Choose a version 1 house collection\.|A candidate file differs[^\n]+/,
      );
      console.error(
        detail?.[0] ??
          'Batch failed. Check the collection, file permissions and local Chromium installation.',
      );
      process.exitCode = 1;
    }
  }
}
