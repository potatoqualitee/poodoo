import { expect, test } from '@playwright/test';

test('Facebook can fetch shared links without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    userAgent: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  });
  const robots = await page.request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/^User-agent: facebookexternalhit\r?\nAllow: \/\r?$/im);
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  const home = 'https://poodoo.town/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', home);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', home);
  const cover = page.locator('#cover img');
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toBeTruthy();
  const wide = home + 'art/poodoo-wide.jpg';
  for (const [attribute, prefix] of [['property', 'og'], ['name', 'twitter']]) {
    const meta = (key: string) => page.locator(`meta[${attribute}="${prefix}:${key}"]`);
    await expect(meta('title')).toHaveAttribute('content', await page.title());
    await expect(meta('description')).toHaveAttribute('content', description!);
    // Messages can tile multiple Open Graph images side by side.
    await expect(meta('image')).toHaveCount(1);
    await expect(meta('image')).toHaveAttribute('content', wide);
    await expect(meta('image:alt')).toHaveAttribute('content', (await cover.getAttribute('alt'))!);
  }
  const square = home + 'art/poodoo-square.jpg';
  await expect(page.locator('link[rel="image_src"]')).toHaveAttribute('href', wide);
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(schema.image).toBe(wide);
  expect(schema.thumbnailUrl).toBe(square);
  for (const [key, value] of Object.entries({ width: 1734, height: 907, type: 'image/jpeg' })) {
    await expect(page.locator(`meta[property="og:image:${key}"]`)).toHaveAttribute('content', String(value));
  }
  for (const url of [wide, square]) {
    const response = await page.request.get(new URL(url).pathname);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/jpeg');
    expect((await response.body()).length).toBeLessThan(500_000);
  }
  await expect(cover).toHaveJSProperty('naturalWidth', 1734);
  await expect(cover).toHaveJSProperty('naturalHeight', 907);
  await expect(page.locator('#open')).toBeHidden();
  await page.close();
});
