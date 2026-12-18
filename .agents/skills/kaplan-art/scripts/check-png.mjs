import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const rules = JSON.parse(await readFile(new URL('../../../../art-direction/character-rules.json', import.meta.url)));

// Decode bytes on a blank offline page. Never navigate to an input or expose its path.
export async function inspectPng(page, bytes, mode = 'image') {
  if (!['image', 'frame', 'sheet', 'portrait'].includes(mode)) throw Error('Unknown PNG layout.');
  if (!bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) throw Error('Expected PNG.');
  const rows = mode === 'sheet' ? rules.directions.length : 1;
  const columns = mode === 'sheet' ? rules.framesPerDirection : 1;
  const cell = mode === 'portrait' ? rules.dialoguePortrait : mode === 'image' ? null : rules.frame;
  return page.evaluate(async ({ base64, rows, columns, cell, mode, directions }) => {
    const data = Uint8Array.fromBase64(base64);
    const bitmap = await createImageBitmap(new Blob([data], { type: 'image/png' }));
    const { width, height } = bitmap;
    const w = cell?.width ?? width, h = cell?.height ?? height;
    const issues = [], frames = [];
    if (width !== w * columns || height !== h * rows) {
      bitmap.close();
      return { width, height, issues: [`Expected ${w * columns} x ${h * rows} pixels.`], frames };
    }
    const ctx = new OffscreenCanvas(width, height).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const label = mode === 'sheet' ? directions[row] + '-' + (col + 1) : mode;
        let left = w, top = h, right = -1, bottom = -1;
        let transparent = 0, partial = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const alpha = pixels[((row * h + y) * width + col * w + x) * 4 + 3];
            if (!alpha) { transparent++; continue; }
            if (alpha < 255) partial++;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = y;
          }
        }
        const bounds = bottom < 0 ? null : [left, top, right, bottom];
        frames.push({ label, bounds, partial });
        if (!bounds) issues.push(label + ' is blank.');
        if (!transparent && (mode === 'frame' || mode === 'sheet')) issues.push(label + ' has no clear background.');
      }
    }
    return { width, height, issues, frames };
  }, { base64: bytes.toString('base64'), rows, columns, cell, mode, directions: rules.directions });
}

if (import.meta.main) {
  let browser;
  try {
    const [mode, file, ...extra] = process.argv.slice(2);
    if (!file || extra.length) throw Error();
    const bytes = await readFile(file);
    browser = await chromium.launch();
    const page = await browser.newPage({ offline: true });
    const result = await inspectPng(page, bytes, mode);
    console.log(JSON.stringify(result));
    if (result.issues.length) process.exitCode = 1;
  } catch {
    console.error('Check the local PNG and Chromium installation. Usage: check-png.mjs image|frame|sheet|portrait file.png');
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
}
