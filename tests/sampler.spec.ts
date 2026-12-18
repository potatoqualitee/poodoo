import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

// The sampler is a separate Worker, outside the game bundle and Pages mirror.
test('Housing Sampler uses the single-house card only for sharing', async ({ page, baseURL, request }) => {
  test.skip(baseURL !== 'https://poodoo.town', 'Only the town domain serves /sampler');
  const previewRequests: string[] = [];
  page.on('request', req => {
    if (new URL(req.url()).pathname.startsWith('/sampler/social')) previewRequests.push(req.url());
  });
  const response = await page.goto('/sampler');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Housing Sampler');
  await expect(page.locator('article .art img').first()).toBeVisible();
  await expect(page.locator('body [src*="/sampler/social"], body [href*="/sampler/social"]')).toHaveCount(0);
  expect(previewRequests).toEqual([]);

  const card = 'https://poodoo.town/sampler/social-v07.png';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', card);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', card);
  const image = await request.get(card);
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/png');
  // Match the exact red brick house, pickup and rain image selected by the owner.
  expect(createHash('sha256').update(await image.body()).digest('hex')).toBe(
    '2313be767d1679c93c1d99160a1b318ad07f7464f12a596f17f6cbe05d820c24',
  );
});
