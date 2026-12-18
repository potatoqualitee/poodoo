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
  for (const [attribute, prefix] of [['property', 'og'], ['name', 'twitter']]) {
    const meta = (key: string) => page.locator(`meta[${attribute}="${prefix}:${key}"]`);
    await expect(meta('title')).toHaveAttribute('content', await page.title());
    await expect(meta('description')).toHaveAttribute('content', description!);
    await expect(meta('image').first()).toHaveAttribute('content', home + 'art/poodoo-wide.jpg');
    await expect(meta('image:alt').first()).toHaveAttribute('content', (await cover.getAttribute('alt'))!);
  }
  const square = home + 'art/poodoo-square.jpg';
  await expect(page.locator('link[rel="image_src"]')).toHaveAttribute('href', square);
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(schema.thumbnailUrl).toBe(square);
  await expect(page.locator('meta[property="og:image"]').nth(1)).toHaveAttribute('content', square);
  await expect(page.locator('meta[property="og:image:alt"]').nth(1)).toHaveAttribute('content', /Poodoo Prairie/);
  for (const [index, name, width, height] of [[0, 'wide', 1512, 790], [1, 'square', 600, 600]] as const) {
    for (const [key, value] of Object.entries({ width, height, type: 'image/jpeg' })) {
      await expect(page.locator(`meta[property="og:image:${key}"]`).nth(index)).toHaveAttribute('content', String(value));
    }
    const response = await page.request.get('/art/poodoo-' + name + '.jpg');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/jpeg');
    expect((await response.body()).length).toBeLessThan(500_000);
  }
  await expect(cover).toHaveJSProperty('naturalWidth', 1512);
  await expect(cover).toHaveJSProperty('naturalHeight', 790);
  await expect(page.locator('#open')).toBeHidden();
  await page.close();
});
