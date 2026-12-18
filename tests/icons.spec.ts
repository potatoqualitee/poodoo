import { expect, test } from '@playwright/test';

test('browser and launcher icons load at their advertised sizes', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]));
  const links = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll(
    nodes => nodes.map(node => ({ src: node.getAttribute('href'), sizes: node.getAttribute('sizes') })),
  );
  expect(links.map(link => link.sizes)).toEqual(expect.arrayContaining(['16x16', '32x32', '180x180']));
  for (const { src, sizes } of [...links, ...manifest.icons]) {
    const dimensions = await page.evaluate(async url => {
      const icon = new Image();
      icon.src = url;
      await icon.decode();
      return [icon.naturalWidth, icon.naturalHeight].join('x');
    }, src);
    expect(dimensions).toBe(sizes);
  }
});
