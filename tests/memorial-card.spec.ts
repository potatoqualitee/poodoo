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
  // The stone and the report flag head the card, as in the report dialog.
  const head = panel.locator('.card-head');
  await expect(head).toHaveText(/Holy Rosary · Stone 1253,647/);
  await head.getByRole('button', {name:'Report a mistake'}).click();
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
    for (const line of el.querySelectorAll('.recorded-as')) line.textContent = '(noted on the tombstone as Sample Name)';
    for (const line of el.querySelectorAll('.survey-date')) line.textContent = 'The 1997 survey gives her death as January 1, 1900.';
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
  // Source links are external, open in a new tab and stay on the two original publishers.
  for (const href of await reader.locator('a').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href)))
    expect(/^https:\/\/(www\.vincentfuneralhome\.net|vermilion\.advantage-preservation\.com)\//.test(href)).toBe(true);
  await expect(reader.locator('a[target="_blank"][rel="noopener noreferrer"]')).toHaveCount(await reader.locator('a').count());
  await expect(reader.locator(`a[href="${expected.url}"]`)).toHaveCount(1);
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
  // Look the stone up by its key: straightened rows may draw it elsewhere.
  const stone = stones.find(s => s.key === '1253,647')!;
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
  // A pale frame shows the stone under the finger before the card opens.
  const pale = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 234 && data[i+1] === 246 && data[i+2] === 255) n++;
    return n;
  });
  if (info.project.use.hasTouch) {
    // A quick tap opens a named stone; a long press is no longer needed.
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[point]});
    await expect.poll(pale).toBeGreaterThan(20);
    await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  } else {
    await page.mouse.move(point.x, point.y);
    await expect(canvas).toHaveCSS('cursor', 'pointer');
  }
  await panel.waitFor({state:'visible', timeout:3000});
  await expect.poll(gold).toBeGreaterThan(20);
  expect(await pale()).toBe(0);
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

type Recorded = {survey: string; birth: string | null; death: string | null; name: string; also?: string[]; sources: string[];
  fixed?: {birth?: string; death?: string}};

test('every restored own name belongs to exactly one survey entry', () => {
  const directory: Record<string, {text: string; birth?: string; death?: string}[]> =
    JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const own: Recorded[] = JSON.parse(readFileSync('world/holy-rosary-own-names.json', 'utf8'));
  const entries = Object.values(directory).flat();
  for (const person of own) {
    expect(entries.filter(entry => entry.text.trim().replace(/\s+/g, ' ') === person.survey &&
      (entry.birth ?? null) === person.birth && (entry.death ?? null) === person.death), person.survey).toHaveLength(1);
    expect(person.sources.length && person.sources.every(url => url.startsWith('https://')), person.survey).toBeTruthy();
    // A fixed date replaces a survey date that exists and differs, and cites the death index.
    for (const [field, value] of Object.entries(person.fixed ?? {})) {
      expect(/^\d{4}-\d\d-\d\d$/.test(value) && person[field as 'birth' | 'death'] && value !== person[field as 'birth' | 'death'],
        person.survey).toBeTruthy();
      expect(person.sources.some(url => url.includes('vitalrecords.sos.la.gov')), person.survey).toBe(true);
    }
  }
});

type Linked = {survey: string; birth: string | null; death: string | null; sources: string[]};
type Line = {text: string; birth?: string | null; death?: string | null};
const sameLine = (entry: Line, record: {survey: string; birth: string | null; death: string | null}) =>
  entry.text.trim().replace(/\s+/g, ' ') === record.survey &&
  (entry.birth ?? null) === record.birth && (entry.death ?? null) === record.death;

type Mausoleums = {sections: Record<string, {roof: number[]; key: string}>};

test('each mausoleum section waits on clear ground in front of its building, with its people', () => {
  const directory: Record<string, Line[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const {sections}: Mausoleums = JSON.parse(readFileSync('world/holy-rosary-mausoleums.json', 'utf8'));
  const grid = JSON.parse(readFileSync('world/generated/holy-rosary-tiles.json', 'utf8'));
  const [west, north] = grid.origin_northwest_m;
  expect(Object.keys(sections).sort()).toEqual(['E', 'F', 'G', 'H']);
  for (const [section, {roof: [, s, e, n], key}] of Object.entries(sections)) {
    expect(directory[key]?.length, section).toBeGreaterThan(20);
    expect(stones.some(stone => stone.key === key), section).toBe(false);
    const [px, py] = key.split(',').map(Number);
    // In front of the east face, the side nearest Irving, level with the building.
    expect(px / 8 + west, section).toBeGreaterThan(e);
    expect(north - py / 8, section).toBeGreaterThan(s);
    expect(north - py / 8, section).toBeLessThan(n);
    const col = Math.floor(px / 16), row = Math.floor(py / 16);
    expect(grid.terrain[row][col] && !grid.obstacles[row][col], section).toBeTruthy();
  }
});

test('a mausoleum opens its section on hover, and a mausoleum person can be walked to', async ({page}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'hover is a mouse interaction');
  const directory: Record<string, Line[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const {sections}: Mausoleums = JSON.parse(readFileSync('world/holy-rosary-mausoleums.json', 'utf8'));
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  // The northern terrace, from the arrival view centred on walking pixel (1400,552).
  const [w, s, e, n] = sections.H.roof.map((v, i) => i % 2 ? (972 - v) * 8 : (v - 18) * 8);
  const point = await canvas.evaluate((el: HTMLCanvasElement, [x, y]) => {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + el.clientLeft + el.clientWidth * (.5 + (x - 1400) / el.width),
             y: rect.top + el.clientTop + el.clientHeight * (.5 + (y - 552) / el.height) };
  }, [(w + e) / 2, (s + n) / 2]);
  await page.mouse.move(point.x, point.y);
  const panel = page.locator('#memorial-card');
  await panel.waitFor({state: 'visible', timeout: 3000});
  await expect(panel.locator('.card-head')).toHaveText(/Holy Rosary · Mausoleum H/);
  await expect(panel.locator('.card-note')).toHaveText('Section H of the 1997 survey. Which building holds it is an estimate.');
  expect(await panel.locator('.card-person').count()).toBeGreaterThanOrEqual(directory[sections.H.key].length);
  await expect(panel.locator('.survey-years').first()).toHaveText(/^1997 survey: \d{4}( – \d{4})?$/);
  await page.screenshot({path: info.outputPath('mausoleum-card.png')});
  await page.mouse.move(5, 5);
  // Someone whose name appears once in the whole directory.
  const all = Object.values(directory).flat().map(entry => entry.text);
  const person = directory[sections.E.key].find(entry => all.filter(text => text === entry.text).length === 1)!;
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.text);
  await page.locator('.walk-to', {hasText: 'Walk to ' + person.text}).click();
  await expect(page.locator('#visit-status')).toHaveText(/^(Walking to|Near) /);
  await expect(page.locator('#visit-status')).not.toHaveText('No clear route from here');
});

type DateFix = {survey: string; birth: string | null; death: string | null; fixed: {birth?: string; death?: string}; sources: string[]};

test('every date fix belongs to one survey entry, and no one dies before birth once fixes apply', () => {
  const directory: Record<string, Line[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const own: Recorded[] = JSON.parse(readFileSync('world/holy-rosary-own-names.json', 'utf8'));
  const fixes: DateFix[] = JSON.parse(readFileSync('world/holy-rosary-date-fixes.json', 'utf8'));
  const entries = Object.values(directory).flat();
  expect(fixes.length).toBeGreaterThan(0);
  for (const person of fixes) {
    expect(entries.filter(entry => sameLine(entry, person)), person.survey).toHaveLength(1);
    expect(own.some(woman => sameLine({text: person.survey, birth: person.birth, death: person.death}, woman)), person.survey).toBe(false);
    expect(Object.keys(person.fixed).length, person.survey).toBeGreaterThan(0);
    for (const [field, value] of Object.entries(person.fixed)) {
      const surveyed = person[field as 'birth' | 'death'];
      expect(/^\d{4}-\d\d-\d\d$/.test(value) && surveyed && value !== surveyed, person.survey).toBeTruthy();
      // The death index covers 1911-1975; a later death rests on the headstone photo.
      const died = person.fixed.death ?? person.death!;
      if (died >= '1911' && died < '1976')
        expect(person.sources.some(url => url.startsWith('https://vitalrecords.sos.la.gov/')), person.survey).toBe(true);
    }
    expect(person.sources.some(url => /^https:\/\/www\.findagrave\.com\/memorial\/\d+$/.test(url)), person.survey).toBe(true);
  }
  const corrected = (entry: Line) => {
    const fix = fixes.find(person => sameLine(entry, person))?.fixed;
    const mine = own.find(woman => sameLine(entry, woman))?.fixed;
    return {...entry, ...fix, ...mine};
  };
  const backwards = entries.map(corrected).filter(entry => entry.birth && entry.death && entry.death < entry.birth);
  expect(backwards.map(entry => entry.text)).toEqual([]);
});

test('a date fix shows the corrected date with the survey reading and its sources', async ({page}) => {
  const fixes: DateFix[] = JSON.parse(readFileSync('world/holy-rosary-date-fixes.json', 'utf8'));
  const person = fixes.find(person => person.fixed.birth && person.sources.length === 2)!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.survey);
  await page.locator('#matches > div', {has: page.locator('.walk-to', {hasText: 'Walk to ' + person.survey})})
    .locator('.preview-person').first().click();
  const dialog = page.locator('#arrival');
  await expect(dialog.locator(`time[datetime="${person.fixed.birth}"]`)).toHaveCount(1);
  await expect(dialog.locator(`time[datetime="${person.birth}"]`)).toHaveCount(0);
  const surveyDate = new Intl.DateTimeFormat('en-US', {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(person.birth!));
  await expect(dialog.locator('.survey-date').first()).toHaveText(`The 1997 survey gives the birth as ${surveyDate}.`);
  await expect(dialog.locator('a', {hasText: 'Louisiana death index'}).first()).toHaveAttribute('target', '_blank');
});

test('every linked record belongs to one survey entry beside a restored own name', () => {
  const directory: Record<string, Line[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const own: Recorded[] = JSON.parse(readFileSync('world/holy-rosary-own-names.json', 'utf8'));
  const linked: Linked[] = JSON.parse(readFileSync('world/holy-rosary-record-links.json', 'utf8'));
  expect(linked.length).toBeGreaterThan(0);
  for (const person of linked) {
    const stones = Object.values(directory).filter(entries => entries.some(entry => sameLine(entry, person)));
    expect(stones.flat().filter(entry => sameLine(entry, person)), person.survey).toHaveLength(1);
    // Her Find a Grave memorial is where the link came from, so she shares the stone.
    expect(own.some(woman => stones[0].some(entry => sameLine(entry, woman))), person.survey).toBe(true);
    expect(own.some(woman => sameLine({text: person.survey, birth: person.birth, death: person.death}, woman)), person.survey).toBe(false);
    expect(person.sources.length && person.sources.every(url => /^https:\/\/www\.findagrave\.com\/memorial\/\d+$/.test(url)),
      person.survey).toBeTruthy();
  }
});

test('a linked stone-mate shows their record in the directory', async ({page}) => {
  const directory: Record<string, Line[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const linked: Linked[] = JSON.parse(readFileSync('world/holy-rosary-record-links.json', 'utf8'));
  // Someone whose name appears only once, so the search finds this person alone.
  const person = linked.find(person => Object.values(directory).flat()
    .filter(entry => entry.text.trim().replace(/\s+/g, ' ') === person.survey).length === 1)!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.survey);
  const row = page.locator('#matches > div', {has: page.locator('.walk-to', {hasText: 'Walk to ' + person.survey})});
  await expect(row.locator('.name-sources a')).toHaveCount(person.sources.length);
  await expect(row.locator('.name-sources a').first()).toHaveAttribute('href', person.sources[0]);
  await expect(row.locator('.name-sources a').first()).toHaveAttribute('target', '_blank');
});

test('a woman recorded as Mrs. shows her own name and keeps the tombstone wording', async ({page}) => {
  const recipes = JSON.parse(readFileSync('world/holy-rosary-headstones.json', 'utf8'));
  const directory: Record<string, {text: string}[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const own: Recorded[] = JSON.parse(readFileSync('world/holy-rosary-own-names.json', 'utf8'));
  // A restored woman alone on a reviewed stone, with another spelling on record.
  const person = own.find(person => person.also?.length && Object.entries(directory).some(([key, entries]) =>
    recipes[key] && entries.length === 1 && entries[0].text === person.survey))!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  const search = page.locator('#directory input[type=search]');
  const row = page.locator('#matches > div', {has: page.locator('.walk-to', {hasText: 'Walk to ' + person.name})});
  const surname = person.survey.split(' ').at(-1);
  for (const term of [person.survey, person.name, `${person.also![0]} ${surname}`]) {
    await search.fill(term);
    await expect(row.locator('.recorded-as')).toHaveText(`(noted on the tombstone as ${person.survey})`);
  }
  await expect(row.locator('.name-sources a').first()).toHaveAttribute('href', person.sources[0]);
  await row.locator('.preview-person').click();
  const dialog = page.locator('#arrival');
  // The stone keeps its carved wording; her own name and sources sit beneath it.
  await expect(dialog.locator('#arrival-name')).toHaveText(person.survey);
  const caption = dialog.locator('.stone-caption');
  await expect(caption).toContainText(`${person.name} (noted on the tombstone as ${person.survey})`);
  await expect(caption.locator('a')).toHaveCount(person.sources.length);
  await expect(caption.locator('a').first()).toHaveAttribute('target', '_blank');
});

test('a date the survey miscopied is carved corrected, with the survey reading noted', async ({page}) => {
  const recipes = JSON.parse(readFileSync('world/holy-rosary-headstones.json', 'utf8'));
  const directory: Record<string, {text: string; birth?: string}[]> = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  const own: Recorded[] = JSON.parse(readFileSync('world/holy-rosary-own-names.json', 'utf8'));
  const person = own.find(person => person.fixed?.death && Object.entries(directory).some(([key, entries]) =>
    recipes[key] && entries.some(entry => entry.text === person.survey && entry.birth === person.birth)))!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.survey);
  await page.locator('#matches > div', {has: page.locator('.walk-to', {hasText: 'Walk to ' + person.name})})
    .locator('.preview-person').click();
  const dialog = page.locator('#arrival');
  await expect(dialog.locator(`time[datetime="${person.fixed!.death}"]`)).toHaveCount(1);
  await expect(dialog.locator(`time[datetime="${person.death}"]`)).toHaveCount(0);
  const surveyDate = new Intl.DateTimeFormat('en-US', {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(person.death!));
  await expect(dialog.locator('.stone-caption .survey-date')).toHaveText(`The 1997 survey gives her death as ${surveyDate}.`);
  await expect(dialog.locator('.stone-caption a', {hasText: 'Louisiana death index'})).toHaveCount(1);
});

test('a survey note follows the named person and the footer buttons stand apart', async ({page,context}, info) => {
  // The 1997 survey lists an unreadable line before the named burial on this stone.
  const entries = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'))['1252,671'];
  expect(entries.map((entry: {text: string}) => /legible/i.test(entry.text))).toEqual([true, false]);
  const stone = stones.find(s => s.key === '1252,671')!;
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const point = await canvas.evaluate((el: HTMLCanvasElement, [sx, sy]) => {
    const rect = el.getBoundingClientRect();
    return { x:rect.left+el.clientLeft+el.clientWidth*(.5+(sx-1400)/el.width),
             y:rect.top+el.clientTop+el.clientHeight*(.5+(sy-552)/el.height) };
  }, [stone.x, stone.y]);
  const panel = page.locator('#memorial-card');
  if (info.project.use.hasTouch) {
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[point]});
    await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  } else {
    await page.mouse.move(point.x, point.y);
  }
  await panel.waitFor({state:'visible', timeout:3000});
  await expect(panel.locator('.card-head')).toHaveText(/Stone 1252,671/);
  const people = panel.locator('.card-person');
  await expect(people).toHaveCount(2);
  await expect(people.first().locator('strong')).toHaveCount(1);
  await expect(people.last().locator('.survey-note')).toHaveText('Inscription unreadable');
  const buttons = panel.locator('.card-foot button');
  await expect(buttons).toHaveText([/View headstone/, /Walk here/]);
  const [view, walk] = await buttons.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  expect(walk.top - view.bottom).toBeGreaterThanOrEqual(8);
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

test('a reviewed stone opens its drawn headstone with the directory name carved on it', async ({page}) => {
  const recipes = JSON.parse(readFileSync('world/holy-rosary-headstones.json', 'utf8'));
  const directory: Record<string, {text: string; reported: boolean; matches: unknown[]}[]> =
    JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8'));
  // A plainly named burial without an obituary, alone on a reviewed stone.
  const [key, [entry]] = Object.entries(directory).find(([key, entries]) => recipes[key] &&
    entries.length === 1 && entries[0].reported && !entries[0].matches.length &&
    /^\p{Lu}\p{Ll}+( \p{Lu}\p{Ll}+)+$/u.test(entries[0].text))!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(entry.text);
  const preview = page.locator('#matches .preview-person:has(.headstone-preview)').first();
  await expect.poll(() => preview.locator('img').evaluate((img: HTMLImageElement) =>
    img.naturalWidth === 240 && img.offsetWidth === 66)).toBe(true);
  await preview.click();
  const dialog = page.locator('#arrival');
  const stone = dialog.locator('.stone-view');
  await expect(stone).toBeInViewport({ratio: 1});
  await expect(stone.locator('canvas')).toHaveAttribute('aria-label', /headstone/);
  expect(await dialog.locator('#arrival-name').textContent() === entry.text).toBe(true);
  // Lettering stays on the stone's own panels.
  expect(await stone.locator('.carving').evaluateAll(panels => panels.length > 0 && panels.every(el =>
    el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1))).toBe(true);
  await expect(dialog.locator('small')).toContainText(key);
  await expect(dialog.getByRole('button', {name: 'Walk to them'})).toBeInViewport({ratio: 1});
});

test('newspaper citations join directory people, or add survey people with their own fields', () => {
  const published = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8')) as Record<string, {text: string}[]>;
  const papers = JSON.parse(readFileSync('world/holy-rosary-newspapers.json', 'utf8')) as
    Record<string, {text: string; newspapers: {url: string}[]}[]>;
  for (const [key, group] of Object.entries(papers)) for (const person of group) {
    const named = published[key]?.some(entry => entry.text === person.text);
    if (named) expect(Object.keys(person).sort()).toEqual(['newspapers', 'text']);
    else expect('reported' in person).toBe(true);
    for (const source of person.newspapers) expect(source.url.startsWith('https://vermilion.advantage-preservation.com/viewer/?fn=')).toBe(true);
  }
});

test('source links open in a new tab without moving the visitor', async ({page, context}, info) => {
  test.setTimeout(150000);
  const papers = JSON.parse(readFileSync('world/holy-rosary-newspapers.json', 'utf8')) as Record<string, {text: string}[]>;
  test.skip(!Object.keys(papers).length, 'No newspaper sources in the export');
  await context.route(/vincentfuneralhome|advantage-preservation/, route => route.fulfill({ body: 'external' }));
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Walk to someone with newspaper sources through the directory, then read the card in place.
  await page.locator('#find-person').click();
  // A name on one stone only, so the walk cannot end at a namesake without sources.
  const published = JSON.parse(readFileSync('world/holy-rosary-memorials.json', 'utf8')) as Record<string, {text: string}[]>;
  const stones = [published, papers].flatMap(file => Object.entries(file).flatMap(([key, group]) => group.map(e => key + '|' + e.text.trim())));
  const all = [...new Set(stones)].map(person => person.split('|')[1]);
  const names = Object.values(papers).flat().map(e => e.text.trim())
    .filter(name => /^\p{L}+( \p{L}\.?)?( \p{L}+)+$/u.test(name) && all.filter(other => other.includes(name)).length === 1);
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

test('a close-up drawing leaves a row estimate at its original key and labels it', async ({page}) => {
  const {stones: later} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8'));
  const [person] = later['1012,1450'];
  expect(person.findagrave).toBe('Section A, Row 10');
  expect(person.stone).toBeUndefined();
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.text);
  await page.locator('#matches .preview-person').click();
  const reader = page.locator('#arrival');
  await expect(reader.locator('.stone-view')).toBeVisible();
  await expect(reader.locator('.reader-actions')).toContainText('1012,1450');
  await expect(reader.locator('.stone-caption .findagrave')).toContainText('Which stone is an estimate.');
});

test('an estimated row with no surviving mapped slab is labeled before and after walking', async ({page}) => {
  const {stones: later} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8'));
  const person = later['1262,726'][0];
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.text);
  const result = page.locator('#matches .walk-to').filter({hasText:'Row estimate only'}).first();
  await expect(result).toContainText(person.findagrave);
  await result.click();
  await expect(page.locator('#arrival .findagrave')).toContainText('No individual stone is mapped here.', {timeout: 20000});
  await expect(page.locator('#arrival .reader-actions')).toContainText('Estimated row location');
});

test('surname-only evidence follows each person from the card to the enlarged stone', async ({page}) => {
  const {stones: later} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8')) as {
    stones: Record<string, {stone?: string; text: string}[]>
  };
  const groups = Object.entries(later).filter(([, group]) => group.some(e => e.stone === 'surname'));
  expect(groups.map(([key, group]) => [key, group.length])).toEqual([
    ['1573,500', 1], ['1598,257', 1], ['1682,463', 2], ['1687,510', 1],
  ]);
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const label = /family name only.*full name was not read/;
  for (const [original, key] of Object.entries({
    '1573,500': '1559,500', '1598,257': '1595,256', '1682,463': '1682,461', '1687,510': '1682,505',
  })) {
    const stone = stones.find(s => s.key === key)!;
    const point = await canvas.evaluate((el: HTMLCanvasElement, [x, y]) => {
      const rect = el.getBoundingClientRect();
      return {x: rect.left + el.clientLeft + el.clientWidth * (.5 + (x - 1400) / el.width),
              y: rect.top + el.clientTop + el.clientHeight * (.5 + (y - 552) / el.height)};
    }, [stone.x, stone.y]);
    await page.mouse.move(point.x, point.y);
    const card = page.locator('#memorial-card');
    await expect(card.locator('.card-head')).toContainText(key);
    const evidence = later[original].map(() => label);
    await expect(card.locator('.card-person .findagrave')).toHaveText(evidence);
    await card.getByRole('button', {name:'View headstone'}).click();
    const reader = page.locator('#arrival');
    await expect(reader.locator('.stone-caption .findagrave')).toHaveText(evidence);
    await reader.getByRole('button', {name:'Close', exact:true}).click();
  }
  // The directory and the map must open the same corrected marker.
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(later['1573,500'][0].text);
  await expect(page.locator('#matches .walk-to')).toContainText(label);
  await page.locator('#matches .preview-person').click();
  await expect(page.locator('#arrival .stone-caption .findagrave')).toHaveText(label);
  await expect(page.locator('#arrival .reader-actions')).toContainText('1559,500');
});

test('a name and dates replace one row estimate without duplicating the memorial', async ({page}) => {
  type Burial = {text: string; sources: string[]; stone?: string; findagrave?: string};
  const {stones}: {stones: Record<string, Burial[]>} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8'));
  const entries = Object.values(stones).flat();
  const ids = entries.map(e => e.sources[0].split('/')[4]);
  expect(new Set(ids).size).toBe(entries.length);
  expect(entries.filter(e => !e.stone)).toHaveLength(407);
  expect(entries.filter(e => e.stone === 'name')).toHaveLength(7);
  expect(entries.filter(e => e.stone === 'surname')).toHaveLength(5);
  // Six newly located people and one former estimate from the same section and row.
  const promoted = entries.filter(e => e.stone === 'name' && e.findagrave);
  expect(promoted).toHaveLength(1);
  expect(promoted[0].sources[0]).toContain('/memorial/196420713/');
  expect(promoted[0].findagrave).toBe('Section C, Row 2');
  expect(stones['1291,903']).toContain(promoted[0]);
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(promoted[0].text);
  await page.locator('#matches .preview-person').click();
  await expect(page.locator('#arrival .stone-caption .findagrave')).toContainText('name and dates');
  await expect(page.locator('#arrival .reader-actions')).toContainText('1291,903');
});

test('a later burial matched by the family name on a reviewed stone can be found and walked to', async ({page}) => {
  type Later = {text: string; sources?: string[]; stone?: string; findagrave?: string};
  const {stones}: {stones: Record<string, Later[]>} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8'));
  const recipes = JSON.parse(readFileSync('world/holy-rosary-headstones.json', 'utf8'));
  const matched = Object.entries(stones).flatMap(([key, people]) =>
    people.filter(person => person.stone === 'surname').map(person => ({key, ...person})));
  expect(matched.length).toBeGreaterThan(0);
  for (const person of matched) {
    // Only reviewed stones, and each person links their own memorial.
    expect(recipes[person.key], person.key).toBeTruthy();
    expect(person.sources?.length === 1 && /^https:\/\/www\.findagrave\.com\/memorial\/\d+\//.test(person.sources[0]), person.text).toBe(true);
  }
  const all = Object.values(stones).flat().map(person => person.text);
  const person = matched.find(person => /^\p{Lu}\p{Ll}+( \p{Lu}\p{Ll}+)+$/u.test(person.text) && all.filter(t => t === person.text).length === 1)!;
  await page.goto('/#holy-rosary');
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.text);
  await page.locator('.walk-to', {hasText: 'Walk to ' + person.text}).click();
  await expect(page.locator('#visit-status')).toHaveText(/^(Walking to|Near) /);
  await expect(page.locator('#visit-status')).not.toHaveText('No clear route from here');
});

test('a later burial whose name and dates were read on a stone shows that evidence and can be walked to', async ({page}) => {
  type Later = {text: string; sources?: string[]; stone?: string; birth?: string; death?: string};
  const {stones: later}: {stones: Record<string, Later[]>} = JSON.parse(readFileSync('world/holy-rosary-findagrave.json', 'utf8'));
  const named = Object.entries(later).flatMap(([key, people]) =>
    people.filter(person => person.stone === 'name').map(person => ({key, ...person})));
  expect(named.length).toBeGreaterThan(0);
  for (const person of named) {
    // Full dates and their own memorial, on one stone only.
    expect(person.birth && person.death, person.text).toBeTruthy();
    expect(person.sources?.length === 1 && /^https:\/\/www\.findagrave\.com\/memorial\/\d+\//.test(person.sources[0]), person.text).toBe(true);
    expect(Object.values(later).flat().filter(other => other.sources?.[0] === person.sources![0]), person.text).toHaveLength(1);
  }
  const person = named.find(person => person.text === 'Willis Demette')!;
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.keyboard.press('-');
  await expect(canvas).toHaveAttribute('width', '960');
  const stone = stones.find(s => s.key === person.key)!;
  const point = await canvas.evaluate((el: HTMLCanvasElement, [x, y]) => {
    const rect = el.getBoundingClientRect();
    return {x: rect.left + el.clientLeft + el.clientWidth * (.5 + (x - 1400) / el.width),
            y: rect.top + el.clientTop + el.clientHeight * (.5 + (y - 552) / el.height)};
  }, [stone.x, stone.y]);
  await page.mouse.move(point.x, point.y);
  const card = page.locator('#memorial-card');
  await expect(card.locator('.card-head')).toContainText(person.key);
  await expect(card).toContainText(person.text);
  await expect(card).toContainText('Matched by the name and dates on this stone in June 2022 Street View.');
  await expect(card).not.toContainText('Which stone is an estimate');
  await page.keyboard.press('0');
  await expect(card).toBeHidden();
  await page.locator('#find-person').click();
  await page.locator('#directory input[type=search]').fill(person.text);
  await page.locator('.walk-to', {hasText: 'Walk to ' + person.text}).click();
  await expect(page.locator('#visit-status')).toHaveText(/^(Walking to|Near) /);
  await expect(page.locator('#visit-status')).not.toHaveText('No clear route from here');
});
