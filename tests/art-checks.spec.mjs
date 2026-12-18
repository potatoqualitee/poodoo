import { expect, test } from '@playwright/test';
import { inspectPng } from '../.agents/skills/kaplan-art/scripts/check-png.mjs';

test('check draft sprite dimensions and each cell independently on synthetic PNGs', async ({ page, context }) => {
  await context.setOffline(true);
  const png = async (width, height) => Buffer.from(await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < 15; i++) {
      ctx.fillRect(i % 4 * 24 + 6, Math.floor(i / 4) * 32 + 3, 10, 29);
    }
    ctx.fillRect(24, 0, 24, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(2, 32, 1, 1);
    return canvas.toDataURL().split(',')[1];
  }, [width, height]), 'base64');
  const sheet = await png(96, 128);
  const report = await inspectPng(page, sheet, 'sheet');
  expect(report.issues).toEqual(['south-2 has no clear background.', 'north-4 is blank.']);
  expect(report.frames).toHaveLength(16);
  expect(report.frames[0].bounds).toEqual([6, 3, 15, 31]);
  expect(report.frames[4]).toEqual({ label: 'west-1', bounds: [2, 0, 15, 31], partial: 1 });
  expect((await inspectPng(page, sheet, 'frame')).issues).toEqual(['Expected 24 x 32 pixels.']);
  expect((await inspectPng(page, await png(24, 32), 'frame')).issues).toEqual([]);
  expect((await inspectPng(page, await png(128, 128), 'portrait')).issues).toEqual([]);
  expect((await inspectPng(page, sheet)).frames).toHaveLength(1);
  await expect(inspectPng(page, Buffer.from('synthetic'))).rejects.toThrow(/Expected PNG/);
});
