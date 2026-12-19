import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

test('inspect a stone offline and dismiss the card', async ({page,context}, info) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.goto('/#holy-rosary');
  await page.reload();
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const point = await canvas.evaluate((el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    // Scene center (1400,552), marker (1253,647).
    return { x:rect.left+el.clientLeft+el.clientWidth*(.5-147/el.width),
             y:rect.top+el.clientTop+el.clientHeight*(.5+95/el.height) };
  });
  const panel = page.locator('#memorial-card');
  if (info.project.use.hasTouch) {
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await panel.waitFor({state:'visible'});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else {
    await page.mouse.move(point.x,point.y);
  }
  await panel.waitFor({state:'visible', timeout:3000});
  if (existsSync('world/generated/memorial-cards.json')) {
    await expect.poll(() => panel.evaluate(el => {
      const img = el.querySelector('img');
      return Boolean(img?.naturalWidth && el.querySelector('button')
        && el.querySelector('strong')?.textContent);
    })).toBe(true);
    const read = panel.getByRole('button', {name:'Read obituary'}).first();
    if (!info.project.use.hasTouch) await read.hover();
    await page.waitForTimeout(350);
    expect(await panel.isVisible()).toBe(true);
    // Keep private data out of visual test artifacts.
    await panel.evaluate(el => {
      for (const time of el.querySelectorAll('time')) time.textContent = 'January 1, 1900';
      for (const name of el.querySelectorAll('strong')) name.textContent = 'Sample Name';
      for (const line of el.querySelectorAll('small')) {
        if (line.textContent?.startsWith('Possible match')) line.textContent = 'Possible match · Sample Name';
      }
      for (const img of el.querySelectorAll('img')) img.style.filter = 'brightness(0.0)';
    });
    await page.screenshot({path:info.outputPath('memorial.png')});
    const before = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
    if (info.project.use.hasTouch) await read.tap();
    else await read.click();
    const reader = page.locator('#arrival');
    await reader.waitFor();
    const entries = JSON.parse(readFileSync('world/generated/memorial-cards.json','utf8'))['1253,647'];
    const expected = entries.flatMap((entry: {matches: unknown[]}) => entry.matches)[0];
    expect(await reader.locator('p').textContent() === expected.obituary && !!expected.obituary).toBe(true);
    // Source links are external, open in a new tab and stay on the two original publishers.
    for (const href of await reader.locator('a').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href)))
      expect(/^https:\/\/(www\.vincentfuneralhome\.net|vermilion\.advantage-preservation\.com)\//.test(href)).toBe(true);
    await expect(reader.locator('a[target="_blank"][rel="noopener noreferrer"]')).toHaveCount(await reader.locator('a').count());
    await expect(reader.locator(`a[href="${expected.url}"]`)).toHaveCount(1);
    expect(await reader.locator('h2').textContent() === expected.name).toBe(true);
    const dates = await reader.locator('time').evaluateAll(nodes => nodes.map(n => n.getAttribute('datetime')));
    expect(dates.length === 2 && dates[0] === expected.birth && dates[1] === expected.death).toBe(true);
    await page.keyboard.press('End');
    if (info.project.use.hasTouch) await reader.getByRole('button', {name:'Close'}).tap();
    else await page.keyboard.press('Escape');
    expect(await reader.isVisible()).toBe(false);
    expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()) === before).toBe(true);
    expect(context.pages().length).toBe(1);
  }
  await page.keyboard.press('Escape');
  expect(await panel.isVisible()).toBe(false);
});

test('thumbnail previews offline and Walk to them visits the same person', async ({page,context}, info) => {
  test.skip(!existsSync('world/generated/memorial-cards.json'), 'Local survey export absent');
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await context.setOffline(true);
  const filter = page.getByRole('checkbox', {name: 'Only with a photo and obituary'});
  await expect(filter).not.toBeChecked();
  const missing = page.locator('#matches button:not([data-obituary]) small');
  expect(await missing.count()).toBeGreaterThan(0);
  if (info.project.use.hasTouch) await filter.tap();
  else await filter.check();
  await expect(missing).toHaveCount(0);
  await page.screenshot({path: info.outputPath('filtered.png'), mask: [page.locator('#matches')]});
  await filter.uncheck();
  expect(await missing.count()).toBeGreaterThan(0);
  await filter.check();
  const choice = page.locator('#matches [data-obituary]').first();
  const thumbnail = page.locator('#matches .preview-person img').first();
  await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) =>
    img.naturalWidth > 0 && img.offsetWidth === 48 && img.offsetHeight === 60)).toBe(true);
  expect(await choice.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);

  const frame = () => page.locator('#walk-canvas').evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const before = await frame();
  if (info.project.use.hasTouch) await thumbnail.tap();
  else await thumbnail.click();
  const dialog = page.locator('#arrival');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('time')).toHaveCount(2);
  await expect(dialog.locator('time').first()).toBeInViewport();
  await expect(dialog.locator('time').last()).toBeInViewport();
  const selected = await dialog.locator('h2').textContent();
  expect(await dialog.evaluate(el => !!el.querySelector('img') && !!el.querySelector('p')?.textContent)).toBe(true);
  await expect(page.locator('#visit-status')).toBeEmpty();
  if (info.project.use.hasTouch) await dialog.getByRole('button', {name:'Close'}).tap();
  else await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(filter).toBeChecked();
  expect(await frame() === before).toBe(true);
  await thumbnail.click();
  const walk = dialog.getByRole('button', {name: 'Walk to them'});
  await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(walk).toBeInViewport({ratio: 1});
  if (info.project.use.hasTouch) await walk.tap();
  else await walk.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#directory')).toBeHidden();
  await expect.poll(() => page.locator('#visit-status').evaluate(el => el.textContent?.startsWith('Walking to '))).toBe(true);
  await dialog.waitFor({state:'visible', timeout:15000});
  await expect(walk).toHaveCount(0);
  await expect.poll(() => dialog.evaluate(el => Boolean(
    el.querySelector('img')?.naturalWidth && el.querySelector('p')?.textContent?.trim() &&
    el.querySelectorAll('time').length === 2 && el.querySelector('a.source-link')
  ))).toBe(true);
  expect(await dialog.locator('h2').textContent() === selected).toBe(true);
  await dialog.evaluate(el => {
    el.querySelector('h2')!.textContent = 'Sample Name';
    el.querySelectorAll('time').forEach((time,i) => time.textContent = i ? 'December 10, 2010' : 'September 20, 1920');
    for (const img of el.querySelectorAll('img')) img.style.filter = 'brightness(0)';
    for (const p of el.querySelectorAll('p')) p.textContent = 'Sample obituary text. '.repeat(60);
    document.querySelector('#visit-status')!.textContent = 'Near Sample Name';
  });
  await page.screenshot({path:info.outputPath('arrival-redacted.png')});
  if (info.project.use.hasTouch) await dialog.getByRole('button', {name:'Close'}).tap();
  else await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.locator('#zoom-in').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#walk-canvas')).toBeVisible();
});

test('source links open in a new tab without moving the visitor', async ({page, context}, info) => {
  test.setTimeout(150000);
  test.skip(!existsSync('world/generated/memorial-cards.json'), 'Local survey export absent');
  const cards = JSON.parse(readFileSync('world/generated/memorial-cards.json', 'utf8')) as Record<string, {sources?: unknown[]; matches: unknown[]}[]>;
  test.skip(!Object.values(cards).some(group => group.some(e => e.sources?.length)), 'No newspaper sources in the export');
  await context.route(/vincentfuneralhome|advantage-preservation/, route => route.fulfill({ body: 'external' }));
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Walk to someone with newspaper sources through the directory, then read the card in place.
  await page.locator('#find-person').click();
  // A name on one stone only, so the walk cannot end at a namesake without sources.
  const text = (e: object) => (e as {text: string}).text.trim();
  const all = Object.values(cards).flat().map(text);
  const names = Object.values(cards).flat().filter(e => e.sources?.length).map(text)
    .filter(name => all.filter(other => other.includes(name)).length === 1);
  await page.locator('#directory input[type="search"]').fill(names[0]);
  await page.locator('#matches .walk-to').first().click();
  const reader = page.locator('#arrival');
  await reader.waitFor({ state: 'visible', timeout: 90000 });
  const before = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const status = await page.locator('#visit-status').textContent();
  const source = reader.locator('.obituary-sources a').first();
  await source.focus();
  await expect(source).toBeFocused();
  const popup = context.waitForEvent('page');
  if (info.project.use.hasTouch) await source.tap();
  else await page.keyboard.press('Enter');
  const opened = await popup;
  expect(opened.url()).toBe(await source.getAttribute('href'));
  await opened.close();
  await expect(reader).toBeVisible();
  expect(await page.locator('#visit-status').textContent()).toBe(status);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()) === before).toBe(true);
  await page.keyboard.press('Escape');
  await expect(reader).toBeHidden();
});
