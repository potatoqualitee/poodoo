import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Renders the real source-list module and card styles with synthetic people only.
const vincent = 'https://www.vincentfuneralhome.net/obituaries/sample-person';
const archive = 'https://vermilion.advantage-preservation.com/viewer/?fn=';
const page = (pub: string, date: string, n: string) => `${archive}${pub}_usa_louisiana_kaplan_${date.replaceAll('-', '')}_english_${n}&df=1&dt=1`;
const herald = (date: string, n = '2', extra = {}) => ({ id: `kh-${date}-${n}`, type: 'newspaper', category: 'obituary',
  publisher: 'Kaplan Herald', published: date, page: n, url: page('kaplan_herald', date, n), ...extra });
const meridional = (date: string, n = '3', extra = {}) => ({ id: `am-${date}-${n}`, type: 'newspaper', category: 'obituary',
  publisher: 'Abbeville Meridional', published: date, page: n, url: page('abbeville_meridional', date, n), ...extra });

const people = {
  vincentOnly: { text: 'Sample Vincent', matches: [{ url: vincent }] },
  newspaperOnly: { text: 'Sample Herald', matches: [], newspapers: [herald('1952-03-12')] },
  newspapers: { text: 'Sample Twice', matches: [], newspapers: [meridional('1961-06-10'), herald('1961-06-07')] },
  vincentAndOne: { text: 'Sample Both', matches: [{ url: vincent }], newspapers: [herald('2014-06-11')] },
  vincentAndMany: { text: 'Sample Many', matches: [{ url: vincent }], newspapers: [
    meridional('2014-06-12'), herald('2014-06-11'), herald('2014-06-18', '6', { category: 'memorial' }),
    { ...herald('2014-06-25', '4'), category: 'funeral' }, meridional('2015-06-12', '5', { category: 'memorial' }),
    { ...herald('2014-06-11', '9'), category: 'death_notice' },
  ] },
  none: { text: 'Sample Unknown', matches: [] },
  longName: { text: 'Sample', matches: [], newspapers: [{ ...herald('1931'), published: '1931', page: null,
    publisher: 'The Very Long Historical Vermilion Parish Weekly Newspaper And Advertiser Of Record' }] },
  partial: { text: 'Sample Partial', matches: [], newspapers: [herald('1974-05'), { ...meridional('1980-02-02'), published: null, page: '' }] },
  duplicate: { text: 'Sample Duplicate', matches: [{ url: vincent }, { url: vincent }], newspapers: [
    herald('1990-01-03'), herald('1990-01-03'), { ...herald('1990-01-03'), id: 'other-id' }] },
  unsafe: { text: 'Sample Unsafe', matches: [{ url: 'javascript:alert(1)' }], newspapers: [
    { ...herald('1990-01-03'), url: 'http://vermilion.advantage-preservation.com/viewer/?fn=x' },
    { ...herald('1990-01-04'), url: 'https://evil.example/viewer' },
    { ...herald('1990-01-05'), url: 'https://user:pw@vermilion.advantage-preservation.com/viewer/' },
    { ...herald('1990-01-06'), publisher: '<img src=x onerror=alert(1)>' },
    herald('1990-01-10', '2', { continued: [{ page: '7', url: page('kaplan_herald', '1990-01-10', '7') }, { page: '8', url: 'https://evil.example' },
      { page: '9', url: page('kaplan_herald', '1990-01-10', '9'), repeat: true }] }),
  ] },
};

async function render(target: Page) {
  const code = stripTypeScriptTypes(readFileSync('game/src/obituary-sources.ts', 'utf8'));
  // The page's own list rules (map key: flex rows with coloured squares) apply first, as in the game.
  const style = readFileSync('game/src/style.css', 'utf8');
  const page = style.slice(style.search(/^ul \{/m), style.indexOf('\n', style.lastIndexOf('li:nth-child')));
  expect(page).toContain('li::before');
  const css = page + readFileSync('game/src/memorial-card.css', 'utf8');
  await target.setContent(`<!doctype html><meta name="viewport" content="width=device-width">
    <style>:root{--night:#101534;--gold:#ffcd60;--cream:#ffefa9;color-scheme:dark}*{box-sizing:border-box}
    [hidden]{display:none!important}body{margin:0;background:#101534;min-height:100vh}
    button{font:inherit;cursor:pointer;color:#ffefa9;background:#171532;border:3px solid #ffefa9}
    ${css}</style>
    <aside id="memorial-card" style="left:6px;top:6px"></aside><dialog id="arrival"><section class="reader-sources"></section></dialog>`);
  await target.addScriptTag({ type: 'module', content: code + `
    window.sourcesModule = { renderSources, personSources, safeUrl, formatPublished };
    window.show = (people, where = 'card') => {
      const host = where === 'card' ? document.querySelector('#memorial-card') : document.querySelector('#arrival .reader-sources');
      host.replaceChildren();
      for (const person of people) {
        const name = document.createElement('strong');
        name.textContent = person.text;
        const box = document.createElement('div');
        box.className = 'card-person';
        box.dataset.person = person.text;
        box.append(name);
        const list = renderSources(person, person.text);
        if (list) box.append(list);
        host.append(box);
      }
      if (where !== 'card') document.querySelector('#arrival').showModal();
    };` });
  await target.waitForFunction(() => 'show' in window);
}

const show = (target: Page, list: object[], where = 'card') =>
  target.evaluate(([list, where]) => (window as any).show(list, where), [list, where] as const);
const links = (target: Page, person: string) =>
  target.locator(`[data-person="${person}"] a`).evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href));

test('each source combination renders the right independent links', async ({ page: target }) => {
  await render(target);
  await show(target, Object.values(people));
  expect(await links(target, 'Sample Vincent')).toEqual([vincent]);
  expect(await links(target, 'Sample Herald')).toEqual([people.newspaperOnly.newspapers[0].url]);
  // Chronological within the category.
  expect(await links(target, 'Sample Twice')).toEqual([people.newspapers.newspapers[1].url, people.newspapers.newspapers[0].url]);
  expect(await links(target, 'Sample Both')).toEqual([vincent, people.vincentAndOne.newspapers[0].url]);
  await expect(target.locator('[data-person="Sample Unknown"] .obituary-sources')).toHaveCount(0);
  // Vincent stays first and visible; categories keep their own headings.
  const many = target.locator('[data-person="Sample Many"]');
  await expect(many.locator('a').first()).toHaveAttribute('href', vincent);
  await expect(many.locator('a:visible')).toHaveCount(3);
  const toggle = many.getByRole('button', { name: 'Show 4 more' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(many.locator('a:visible')).toHaveCount(7);
  await expect(many.locator('h3')).toHaveText(['Obituaries (3)', 'Death notice', 'Funeral announcement', 'Memorial notices (2)']);
  await expect(many.locator('a').nth(1)).toHaveAccessibleName(/Kaplan Herald obituary for Sample Many, June 11, 2014, page 2 \(opens in a new tab\)/);
  // Missing or partial dates and pages are shown only as far as they are known.
  await expect(target.locator('[data-person="Sample Partial"] .source-meta')).toHaveText(['May 1974 · Page 2']);
  await expect(target.locator('[data-person="Sample Partial"] .source-title')).toHaveText(['Kaplan Herald', 'Abbeville Meridional']);
  await expect(target.locator('[data-person="Sample"] .source-meta')).toHaveText(['1931']);
  // Duplicates collapse to one link per URL.
  expect(await links(target, 'Sample Duplicate')).toEqual([vincent, people.duplicate.newspapers[0].url]);
  // Unsafe links are dropped and text is never parsed as markup.
  const unsafe = await links(target, 'Sample Unsafe');
  expect(unsafe).toEqual([people.unsafe.newspapers[3].url, people.unsafe.newspapers[4].url, page('kaplan_herald', '1990-01-10', '7'),
    page('kaplan_herald', '1990-01-10', '9')]);
  await expect(target.locator('[data-person="Sample Unsafe"] img')).toHaveCount(0);
  await expect(target.locator('[data-person="Sample Unsafe"] .source-continued')).toHaveText(['Continued on page 7 ↗', 'Also printed on page 9 ↗']);
  for (const anchor of await target.locator('a').all()) {
    await expect(anchor).toHaveAttribute('target', '_blank');
    await expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
  }
});

test('shared memorials keep each person’s links under their own name', async ({ page: target }) => {
  await render(target);
  await show(target, [people.vincentAndOne, people.newspapers, people.none]);
  const groups = await target.locator('.card-person').evaluateAll(nodes => nodes.map(node =>
    [node.querySelector('strong')!.textContent, [...node.querySelectorAll('a')].map(a => a.getAttribute('href'))]));
  expect(groups).toEqual([
    ['Sample Both', [vincent, people.vincentAndOne.newspapers[0].url]],
    ['Sample Twice', [people.newspapers.newspapers[1].url, people.newspapers.newspapers[0].url]],
    ['Sample Unknown', []],
  ]);
});

test('keyboard, touch, scrolling and viewport containment', async ({ page: target }, info) => {
  await render(target);
  await show(target, [people.vincentAndMany, people.longName, people.newspapers, people.vincentAndOne]);
  const card = target.locator('#memorial-card');
  const box = await card.boundingBox();
  const view = target.viewportSize()!;
  expect(box!.x >= 0 && box!.x + box!.width <= view.width && box!.y + box!.height <= view.height).toBe(true);
  expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  // One link per row, without the map key's coloured markers.
  const rows = await card.locator('.obituary-sources').first().locator('li:visible').evaluateAll(items => items.map(li => ({
    top: li.getBoundingClientRect().top, bottom: li.getBoundingClientRect().bottom, marker: getComputedStyle(li, '::before').content })));
  expect(rows.length).toBeGreaterThan(1);
  rows.forEach((row, i) => { expect(row.marker).toBe('none'); if (i) expect(row.top).toBeGreaterThanOrEqual(rows[i - 1].bottom - 1); });
  // Comfortable touch targets.
  for (const height of await card.locator('.source-link:visible, .sources-toggle').evaluateAll(n => n.map(e => e.getBoundingClientRect().height)))
    expect(height).toBeGreaterThanOrEqual(44);
  // Keyboard: links and the toggle are reachable in reading order with a visible focus ring.
  await card.locator('a').first().focus();
  await expect(card.locator('a').first()).toHaveCSS('outline-style', 'solid');
  for (let i = 0; i < 3; i++) await target.keyboard.press('Tab');
  await expect(card.getByRole('button', { name: /Show \d more/ })).toBeFocused();
  await target.keyboard.press('Enter');
  await expect(card.locator('.obituary-sources').first().locator('a').nth(3)).toBeFocused();
  await expect(card.locator('.obituary-sources').first().locator('a:visible')).toHaveCount(7);
  // The long card scrolls inside itself.
  const scrolls = await card.evaluate(el => { el.scrollTop = el.scrollHeight; return el.scrollTop > 0; });
  expect(scrolls).toBe(true);
  if (info.project.use.hasTouch) {
    const last = card.locator('a').last();
    await last.scrollIntoViewIfNeeded();
    const popup = target.waitForEvent('popup');
    await target.context().route('https://**/*', route => route.fulfill({ body: 'external' }));
    await last.tap();
    expect((await popup).url()).toBe(await last.getAttribute('href'));
  }
  await target.screenshot({ path: info.outputPath('sources-card.png') });
  await show(target, [people.vincentAndMany], 'reader');
  await target.locator('#arrival').getByRole('button', { name: /Show/ }).click();
  await target.screenshot({ path: info.outputPath('sources-reader.png') });
});

test('date and URL helpers reject malformed input', async ({ page: target }) => {
  await render(target);
  const result = await target.evaluate(() => {
    const m = (window as any).sourcesModule;
    return [m.formatPublished('2014-06-11'), m.formatPublished('2014-13'), m.formatPublished('June 2014'), m.formatPublished(null),
            m.safeUrl('https://www.vincentfuneralhome.net/obituaries/a b'), m.safeUrl('https://www.vincentfuneralhome.net.evil.test/x'),
            m.safeUrl('https://vermilion.advantage-preservation.com\\@evil.test/')];
  });
  expect(result).toEqual(['June 11, 2014', '2014', '', '', null, null, null]);
});
