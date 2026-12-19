// Obituary and newspaper source links for one person on a memorial card.
// Kept free of imports so tests can render it directly with synthetic data.

export type Category = 'obituary' | 'death_notice' | 'funeral' | 'memorial' | 'reference';
// A continuation page, or the same notice printed again in the issue (repeat).
export type Continuation = { page?: string | null; url: string; repeat?: boolean };
export type Source = {
  id: string;
  type: 'funeral_home' | 'newspaper';
  category?: Category;
  publisher: string;
  published?: string | null;
  page?: string | null;
  url: string;
  continued?: Continuation[];
};
type Person = { matches: { url?: string | null }[]; newspapers?: Source[] };

// Only these original publishers are linked from the walk.
const hosts = new Set(['www.vincentfuneralhome.net', 'vermilion.advantage-preservation.com']);
const order: Category[] = ['obituary', 'death_notice', 'funeral', 'memorial', 'reference'];
const headings: Record<Category, [string, string]> = {
  obituary: ['Obituary', 'Obituaries'],
  death_notice: ['Death notice', 'Death notices'],
  funeral: ['Funeral announcement', 'Funeral announcements'],
  memorial: ['Memorial notice', 'Memorial notices'],
  reference: ['Newspaper reference', 'Other newspaper references'],
};
const nouns: Record<Category, string> = {
  obituary: 'obituary', death_notice: 'death notice', funeral: 'funeral announcement',
  memorial: 'memorial notice', reference: 'newspaper reference',
};
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
// Lists longer than this collapse to the first `shown` links.
export const collapseAfter = 4;
const shown = 3;

export function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 600 || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && hosts.has(url.host) && !url.username && !url.password
      ? url.href : null;
  } catch {
    return null;
  }
}

// Accepts full or partial ISO dates and keeps whatever precision the source gives.
export function formatPublished(value?: string | null) {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value ?? '');
  if (!match) return '';
  const [, year, month, day] = match;
  const name = month ? months[Number(month) - 1] : undefined;
  if (month && !name) return year;
  return day ? `${name} ${Number(day)}, ${year}` : name ? `${name} ${year}` : year;
}

function clean(text: unknown, limit = 80) {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, limit) : '';
}

/** Whether a person has any obituary to show: a Vincent match or a newspaper source. */
export function hasSources(person: Person) {
  return person.matches.length > 0 || (person.newspapers?.length ?? 0) > 0;
}

/** Vincent links from this person's own matches, then their newspaper sources, deduplicated. */
export function personSources(person: Person): Source[] {
  const seen = new Set<string>();
  const list: Source[] = [];
  for (const match of person.matches) {
    const url = safeUrl(match.url);
    if (url && !seen.has(url)) {
      seen.add(url);
      list.push({ id: url, type: 'funeral_home', category: 'obituary', publisher: 'Vincent Funeral Home', url });
    }
  }
  for (const source of person.newspapers ?? []) {
    const url = safeUrl(source?.url);
    const publisher = clean(source?.publisher, 160);
    if (!url || !publisher || seen.has(url)) continue;
    seen.add(url);
    const continued: Continuation[] = [];
    for (const part of Array.isArray(source.continued) ? source.continued : []) {
      const next = safeUrl(part?.url);
      if (!next || seen.has(next)) continue;
      seen.add(next);
      continued.push({ page: clean(part.page, 12) || null, url: next, repeat: part.repeat === true });
    }
    list.push({
      id: clean(source.id, 120) || url,
      type: source.type === 'funeral_home' ? 'funeral_home' : 'newspaper',
      category: order.includes(source.category!) ? source.category : 'reference',
      publisher, published: formatPublished(source.published) ? source.published : null,
      page: clean(source.page, 12) || null, url, continued,
    });
  }
  return list;
}

function arrow() {
  const mark = document.createElement('span');
  mark.className = 'source-arrow';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '↗';
  return mark;
}

function link(source: Source, name: string) {
  const anchor = document.createElement('a');
  anchor.className = 'source-link';
  anchor.href = source.url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.referrerPolicy = 'no-referrer';
  const title = document.createElement('span');
  title.className = 'source-title';
  title.textContent = source.publisher;
  anchor.append(title);
  const date = formatPublished(source.published);
  const details = [date, source.page && 'Page ' + source.page].filter(Boolean).join(' · ');
  if (details) {
    const meta = document.createElement('span');
    meta.className = 'source-meta';
    meta.textContent = details;
    anchor.append(meta);
  }
  anchor.append(arrow());
  const noun = nouns[source.category ?? 'reference'];
  anchor.setAttribute('aria-label', [source.publisher + ' ' + noun + (name ? ' for ' + name : ''),
    date, source.page && 'page ' + source.page].filter(Boolean).join(', ') + ' (opens in a new tab)');
  const item = document.createElement('li');
  item.append(anchor);
  for (const part of source.continued ?? []) {
    const more = document.createElement('a');
    more.className = 'source-continued';
    more.href = part.url;
    more.target = '_blank';
    more.rel = 'noopener noreferrer';
    more.referrerPolicy = 'no-referrer';
    more.textContent = (part.repeat ? 'Also printed' : 'Continued') + (part.page ? ' on page ' + part.page : '');
    more.append(' ', arrow());
    more.setAttribute('aria-label', more.textContent.replace(' ↗', '') + ', ' + source.publisher +
      (date ? ' ' + date : '') + ' (opens in a new tab)');
    item.append(more);
  }
  return item;
}

/** Grouped, chronological source links, or null when the person has none. */
export function renderSources(person: Person, name = ''): HTMLElement | null {
  const sources = personSources(person);
  if (!sources.length) return null;
  const section = document.createElement('section');
  section.className = 'obituary-sources';
  const groups = order.map(category => sources.filter(s => s.category === category)
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'funeral_home' ? -1 : 1)
      || (a.published ?? '9999').localeCompare(b.published ?? '9999')
      || a.publisher.localeCompare(b.publisher)))
    .map((list, i) => [order[i], list] as const).filter(([, list]) => list.length);
  const total = sources.length;
  const hidden: HTMLElement[] = [];
  let count = 0;
  for (const [category, list] of groups) {
    const heading = document.createElement('h3');
    heading.textContent = headings[category][list.length > 1 ? 1 : 0] +
      (list.length > 1 ? ` (${list.length})` : '');
    const items = document.createElement('ul');
    for (const source of list) {
      const item = link(source, name);
      if (total > collapseAfter && count >= shown) {
        item.hidden = true;
        hidden.push(item);
      }
      items.append(item);
      count++;
    }
    // A group whose links are all collapsed stays out of sight until expanded.
    if ([...items.children].every(child => (child as HTMLElement).hidden)) heading.hidden = items.hidden = true;
    section.append(heading, items);
  }
  if (hidden.length) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sources-toggle';
    toggle.textContent = `Show ${hidden.length} more`;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.onclick = event => {
      event.stopPropagation();
      for (const item of hidden) item.hidden = false;
      for (const el of section.querySelectorAll<HTMLElement>('h3[hidden], ul[hidden]')) el.hidden = false;
      toggle.remove();
      hidden[0]?.querySelector('a')?.focus();
    };
    section.append(toggle);
  }
  return section;
}
