import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

const sample = 'https://poodoo.town/sample';

test('old sampler links lead to the same Housing Sampler', async ({ request, baseURL }) => {
  test.skip(baseURL !== 'https://poodoo.town', 'Only the town domain serves /sample');
  for (const path of ['/sampler', '/sampler/', '/sample/', '/sampler?ref=share']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).pathname).toBe('/sample');
  }
});

test('Housing Sampler uses the single-house card only for sharing', async ({ page, baseURL, request }) => {
  test.skip(baseURL !== 'https://poodoo.town', 'Only the town domain serves /sample');
  const previewRequests: string[] = [];
  page.on('request', req => {
    if (/^\/sampler?\/social/.test(new URL(req.url()).pathname)) previewRequests.push(req.url());
  });
  const response = await page.goto('/sample');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(sample);
  await expect(page).toHaveTitle('Housing Sampler · Poodoo Prairie');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', sample);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', sample);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Poodoo Prairie · Housing Sampler');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Housing Sampler');
  await expect(page.locator('article .art img').first()).toBeVisible();
  await expect(page.locator('body [src*="/social"], body [href*="/social"]')).toHaveCount(0);
  expect(previewRequests).toEqual([]);

  const card = sample + '/social-v09.png';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', card);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', card);
  const image = await request.get(card);
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/png');
  // Match the exact red brick house, pickup and rain image selected by the owner.
  expect(createHash('sha256').update(await image.body()).digest('hex')).toBe(
    '5898033a69d00efa929fbad3f7bd2c472540ed1b3728e024031184a1b5e7447e',
  );
});
