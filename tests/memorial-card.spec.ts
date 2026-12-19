import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stones } from '../game/src/cemetery';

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
  async function inspectStone() {
    if (info.project.use.hasTouch) {
      const session = await context.newCDPSession(page);
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await panel.waitFor({state:'visible'});
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else {
      await page.mouse.move(point.x,point.y);
    }
    await panel.waitFor({state:'visible', timeout:3000});
  }
  await inspectStone();
  await expect(panel).not.toContainText('Estimated location');
  await panel.getByRole('button', {name:'Report a mistake'}).click();
  const report = page.locator('#correction');
  await expect(report).toContainText('1253,647');
  await expect(report).toContainText('Sending is unavailable');
  await report.locator('textarea').pressSequentially('Was 10 days');
  await expect(report.locator('textarea')).toHaveValue('Was 10 days');
  await expect(report.locator('select')).toBeVisible();
  await report.screenshot({path: info.outputPath('correction.png')});
  await report.getByText('Close').click();
  await expect(report).toBeHidden();
  await inspectStone();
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
  if (info.project.use.hasTouch) await read.tap();
  else await read.click();
  const reader = page.locator('#arrival');
  await reader.waitFor();
  // The card and its outline close as the reader opens; reading leaves the scene as it is.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const before = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const entries = JSON.parse(readFileSync('world/holy-rosary-memorials.json','utf8'))['1253,647'];
  const expected = entries.flatMap((entry: {matches: unknown[]}) => entry.matches)[0];
  expect(await reader.locator('p').textContent() === expected.obituary && !!expected.obituary).toBe(true);
  await expect(reader.locator('a')).toHaveCount(0);
  expect(await reader.locator('h2').textContent() === expected.name).toBe(true);
  const dates = await reader.locator('time').evaluateAll(nodes => nodes.map(n => n.getAttribute('datetime')));
  expect(dates.length === 2 && dates[0] === expected.birth && dates[1] === expected.death).toBe(true);
  await reader.locator('.report').click();
  expect(await report.locator('option:checked').textContent() === expected.name).toBe(true);
  await report.getByText('Close').click();
  await page.keyboard.press('End');
  if (info.project.use.hasTouch) await reader.getByRole('button', {name:'Close'}).tap();
  else await page.keyboard.press('Escape');
  expect(await reader.isVisible()).toBe(false);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()) === before).toBe(true);
  expect(context.pages().length).toBe(1);
  await page.keyboard.press('Escape');
  expect(await panel.isVisible()).toBe(false);
});

// A pointer on the grass just beside a small named stone still selects it.
test('select a named stone from beside it, then walk there', async ({page,context}, info) => {
  const stone = stones.find(s => s.x === 1253 && s.y === 647)!;
  expect(stone.named).toBe(true);
  const gap = (x: number, y: number, s: typeof stone) =>
    Math.hypot(Math.max(0, Math.abs(x - s.x) - s.length/2), Math.max(0, Math.abs(y - s.y) - s.width/2));
  const candidates = [[stone.x - stone.length/2 - 3, stone.y], [stone.x + stone.length/2 + 3, stone.y],
    [stone.x, stone.y + stone.width/2 + 4]];
  const margin = ([x, y]: number[]) => Math.min(...stones.filter(s => s !== stone).map(s => gap(x, y, s))) - gap(x, y, stone);
  const [sx, sy] = candidates.sort((a, b) => margin(b) - margin(a))[0];
  expect(margin([sx, sy])).toBeGreaterThan(2);
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const point = await canvas.evaluate((el: HTMLCanvasElement, [sx, sy]) => {
    const rect = el.getBoundingClientRect();
    // Scene center (1400,552) on entry.
    return { x:rect.left+el.clientLeft+el.clientWidth*(.5+(sx-1400)/el.width),
             y:rect.top+el.clientTop+el.clientHeight*(.5+(sy-552)/el.height) };
  }, [sx, sy]);
  const gold = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i+1] === 205 && data[i+2] === 96) n++;
    return n;
  });
  expect(await gold()).toBe(0);
  const panel = page.locator('#memorial-card');
  if (info.project.use.hasTouch) {
    // A quick tap opens a named stone; a long press is no longer needed.
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[point]});
    await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  } else {
    await page.mouse.move(point.x, point.y);
  }
  await panel.waitFor({state:'visible', timeout:3000});
  await expect.poll(gold).toBeGreaterThan(20);
  const before = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await panel.getByRole('button', {name:'Walk here'}).click();
  await expect(panel).toBeHidden();
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).not.toBe(before);
  await expect.poll(gold).toBeGreaterThan(20);
  await page.screenshot({path: info.outputPath('walk-here.png')});
});

test('thumbnail previews offline and Walk to them visits the same person', async ({page,context}, info) => {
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
    el.querySelectorAll('time').length === 2 && !el.querySelector('a')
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

test('incomplete survey labels remain searchable without placeholder punctuation', async ({page}) => {
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  const search = page.locator('#directory input[type=search]');
  const names = page.locator('#matches .walk-to');
  await search.fill('partial name');
  await expect(names.first()).toBeVisible();
  expect(await names.evaluateAll(rows => rows.every(row =>
    row.textContent?.includes('(partial name)') && !row.textContent.includes('?')))).toBe(true);
  for (const term of ['unmarked', 'legible', 'inscription unreadable']) {
    await search.fill(term);
    await expect(page.locator('#matches')).toHaveText('No matching names');
  }
});

test('email link highlights the selected grave on entry', async ({page}, info) => {
  const entries = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'))['1253,647'];
  const index = entries.findIndex((entry: {matches: unknown[]}) => entry.matches.length);
  const name = entries[index].matches[0].name;
  await page.goto('/#holy-rosary/1253,647/' + index);
  const status = page.locator('#visit-status');
  await expect.poll(() => status.evaluate((el, name) => el.textContent === 'Near ' + name, name)).toBe(true);
  await page.screenshot({path: info.outputPath('linked-grave.png'), mask: [status]});
  await page.locator('#back').click();
  await expect(page.locator('#cover')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
});

test('find an inscribed stone, walk to it and read the carving offline', async ({page,context}, info) => {
  const key = '1660,481';
  const inscription = JSON.parse(readFileSync('world/holy-rosary-inscriptions.json', 'utf8'))[key];
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await context.setOffline(true);
  const search = page.locator('#directory input[type=search]');
  const result = page.locator('#matches .walk-to');
  for (const term of [inscription.name, inscription.nickname]) {
    await search.fill(term);
    await expect(result).toHaveCount(1);
    expect((await result.textContent())?.includes(inscription.name)).toBe(true);
  }
  await expect(page.locator('#matches [data-obituary]')).toHaveCount(0);
  await page.locator('#matches .preview-person').click();
  const dialog = page.locator('#arrival');
  const carving = dialog.locator('.headstone.fairy-palette');
  await expect(carving).toBeInViewport({ratio: 1});
  expect(await carving.evaluate(el => getComputedStyle(el).backgroundImage.startsWith('url('))).toBe(true);
  const walk = dialog.getByRole('button', {name:'Walk to them'});
  const size = page.viewportSize();
  if (info.project.use.hasTouch && size) {
    await page.setViewportSize({width:568, height:320});
    await expect(carving).toBeInViewport({ratio: 1});
    await expect(walk).toBeInViewport({ratio: 1});
    await page.setViewportSize(size);
  }
  await walk.click();
  await expect(page.locator('#visit-status')).toHaveText(/^Walking to /);
  await expect(carving).toBeVisible({timeout: 18000});
  await expect(walk).toHaveCount(0);
  await expect(dialog.locator('small')).toContainText(key);
  expect(await carving.locator('h2').textContent() === inscription.name).toBe(true);
  expect(await carving.locator('figcaption').textContent() === inscription.epitaph).toBe(true);
  const dates = await carving.locator('time').evaluateAll(nodes => nodes.map(n => n.getAttribute('datetime')));
  expect(dates[0] === inscription.birth && dates[1] === inscription.death).toBe(true);
  await dialog.getByRole('button', {name:'Close'}).click();

  // The visitor stands 24 walking pixels west of the slab. Hit the carving
  // above its surface, so a plain slab or a neighbouring marker fails here.
  await page.keyboard.press('0');
  await page.locator('#walk-canvas').evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  const point = await page.locator('#walk-canvas').evaluate((el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    return { x:rect.left+el.clientLeft+el.clientWidth*(.5+30/el.width),
             y:rect.top+el.clientTop+el.clientHeight*(.5-7/el.height) };
  });
  const view = page.locator('#memorial-card').getByRole('button', {name:'View headstone'});
  if (info.project.use.hasTouch) {
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await view.waitFor({timeout: 3000});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await view.tap();
  } else {
    await page.mouse.move(point.x,point.y);
    await view.click({timeout:3000});
  }
  await expect(carving).toBeVisible();
  await expect(dialog.locator('small')).toContainText(key);
});
