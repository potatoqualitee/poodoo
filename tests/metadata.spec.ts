import { expect, test } from '@playwright/test';

test('shared links work without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto('/');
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
    await expect(meta('image')).toHaveAttribute('content', new URL((await cover.getAttribute('src'))!, home).href);
    await expect(meta('image:alt')).toHaveAttribute('content', (await cover.getAttribute('alt'))!);
  }
  await expect(cover).toHaveJSProperty('naturalWidth', 1512);
  await expect(cover).toHaveJSProperty('naturalHeight', 790);
  await expect(page.locator('#open')).toBeHidden();
  await page.close();
});
