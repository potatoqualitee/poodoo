import records from '../../world/holy-rosary-inscriptions.json' with { type: 'json' };
import recipes from '../../world/holy-rosary-headstones.json' with { type: 'json' };
import details from '../../world/holy-rosary-marker-details.json' with { type: 'json' };
import corrections from '../../world/holy-rosary-corrections.json' with { type: 'json' };
import { drawHeadstone, type Headstone } from './headstone-art';

// Keep transcriptions separate from the periodically rebuilt survey directory.
export type Inscription = (typeof records)[keyof typeof records];
export const inscriptions: Record<string, Inscription> = records;

const date = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

function carvedDate(iso: string) {
  const time = document.createElement('time');
  time.dateTime = iso;
  time.textContent = date.format(new Date(iso)).replace(/^([A-Za-z]{3}) /, '$1. ');
  return time;
}

// Keep the carved words selectable and legible, including without the artwork.
export function headstone(stone: Inscription) {
  const figure = document.createElement('figure');
  figure.className = 'headstone ' + stone.design;
  const carving = document.createElement('span');
  carving.setAttribute('role', 'img');
  carving.setAttribute('aria-label', 'Curved gray granite with a fairy holding a star wand on the left, a paint palette and brushes on the right, and a brick at the base.');
  const name = document.createElement('h2');
  name.id = 'arrival-name';
  name.textContent = stone.name;
  const nickname = document.createElement('div');
  nickname.textContent = '(' + stone.nickname + ')';
  const dates = document.createElement('div');
  dates.append(carvedDate(stone.birth), ' – ', carvedDate(stone.death));
  const epitaph = document.createElement('figcaption');
  epitaph.textContent = stone.epitaph;
  figure.append(carving, name, nickname, dates, epitaph);
  return figure;
}

// Every other reviewed stone is drawn from a street-view recipe. The names and
// dates come from the directory, so only the stone's appearance is recorded.
export const headstones = { ...recipes, ...details } as unknown as Record<string, Headstone>;
// Stones drawn from a grave photo alone. A photo shows the stone, not its plot.
export const photoOnly = new Set(Object.keys(details).filter(key => !(key in recipes)));
// A recipe reviewed on a stone the imagery corrections rebuilt follows that
// marker to its new key, along with the partner of a shared monument.
const renamed = new Map(Object.entries(corrections.headstones.moved).map(([to, from]) => [from, to]));
export const reviewedStoneKey = (key: string) => renamed.get(key) ?? key;
for (const [from, to] of renamed) {
  const recipe = { ...headstones[from] };
  if (recipe.shared) recipe.shared = renamed.get(recipe.shared) ?? recipe.shared;
  headstones[to] = recipe;
  delete headstones[from];
}

const shapeWords: Record<string, string> = {
  tablet: 'upright', serpentine: 'serpentine-top', round: 'round-top', segment: 'curved-top',
  peak: 'gabled', gothic: 'pointed-arch', heart: 'heart-shaped', 'double-heart': 'double-heart',
  cross: 'cross-shaped', 'cross-top': 'cross-topped', celtic: 'Celtic cross', slant: 'slant',
  bevel: 'bevel', pillow: 'pillow', flat: 'flat', book: 'open-book', double: 'double upright',
  wave: 'wave-shaped', teardrop: 'teardrop', oval: 'oval', obelisk: 'obelisk', column: 'column',
  statue: 'statue', custom: 'shaped',
};
const carvingWords: Record<string, string> = {
  'cross-rays': 'cross with rays', 'praying-hands': 'praying hands', 'sacred-heart': 'Sacred Heart',
  'last-supper': 'Last Supper', 'fleur-de-lis': 'fleur-de-lis', mary: 'Mary', jesus: 'Jesus',
  louisiana: 'Louisiana outline', rings: 'wedding rings', hearts: 'two hearts',
};

function describe(h: Headstone) {
  const stone = h.stone.replace('-', ' ');
  const finish = h.finish === 'rough' ? 'rock-edged ' : h.finish === 'polished' ? 'polished ' : '';
  const parts = [`${finish}${stone} ${shapeWords[h.shape] ?? 'upright'} headstone`];
  if (h.base) parts.push(`on a ${h.base === 'rough' ? 'rock-edged' : h.base} base`);
  const carved = (h.motifs ?? []).map(([m]) => carvingWords[m] ?? m.replace(/-/g, ' '));
  if (carved.length) parts.push('carved with ' + [...new Set(carved)].join(' and '));
  if (h.photo) parts.push(h.photo > 1 ? 'two oval photos' : 'an oval photo');
  if (h.vases) parts.push(h.vases === 'both' ? 'two vases of flowers' : 'a vase of flowers');
  else if (h.flowers?.length) parts.push('flowers');
  const text = parts.join(', ');
  return text[0].toUpperCase() + text.slice(1) + '.';
}

export type Carved = { name: string; birth?: string | null; death?: string | null };

function carvedDates(person: Carved, split: boolean) {
  const dates = document.createElement('div');
  const valid = (iso?: string | null) => iso && /^\d{4}-\d\d-\d\d$/.test(iso) ? iso : '';
  const [birth, death] = [valid(person.birth), valid(person.death)];
  if (!birth && !death) return dates;
  if (birth) dates.append(carvedDate(birth));
  if (birth && death) dates.append(split ? document.createElement('br') : ' – ');
  if (death) dates.append(carvedDate(death));
  return dates;
}

// Lettering sits on the stone's own panels and shrinks to fit long names.
export function carvedStone(key: string, people: Carved[]) {
  const recipe = headstones[key];
  const drawn = drawHeadstone(recipe, key);
  const figure = document.createElement('figure');
  figure.className = 'stone-view';
  drawn.canvas.setAttribute('role', 'img');
  drawn.canvas.setAttribute('aria-label', describe(recipe));
  figure.append(drawn.canvas);
  const ink = recipe.lettering ?? (drawn.light ? 'dark' : 'light');
  const panels = drawn.panels.filter(p => p.w > .08 && p.h > .06);
  const groups: Carved[][] = panels.map(() => []);
  people.forEach((person, i) => groups[Math.min(i, groups.length - 1)]?.push(person));
  panels.forEach((panel, i) => {
    if (!groups[i].length) return;
    const carving = document.createElement('div');
    carving.className = 'carving ' + ink;
    Object.assign(carving.style, {
      left: panel.x * 100 + '%', top: panel.y * 100 + '%',
      width: panel.w * 100 + '%', height: panel.h * 100 + '%',
    });
    // Names wrap at most once. Size by the longest word or half-name, and by
    // the panel height shared between the people carved on it.
    const width = panel.w * 100;
    const longest = Math.max(...groups[i].flatMap(({name}) => [...name.split(' ').map(w => w.length), name.length / 2]));
    const tall = panel.h * 100 * 17 / 24 / (groups[i].length * 4.4);
    carving.style.setProperty('--size', Math.max(2.3, Math.min(4.4, width / (longest * .74), tall)).toFixed(2) + 'cqw');
    for (const person of groups[i]) {
      const name = document.createElement(figure.querySelector('h2') ? 'div' : 'h2');
      if (name.tagName === 'H2') name.id = 'arrival-name';
      name.className = 'carved-name';
      name.textContent = person.name;
      carving.append(name, carvedDates(person, width < 46));
    }
    figure.append(carving);
  });
  return figure;
}

// Once laid out, shrink any panel's lettering that still overflows it.
// A crowded panel keeps the names and drops the dates, which the card lists.
export function fitCarving(figure: HTMLElement) {
  for (const carving of figure.querySelectorAll<HTMLElement>('.carving')) {
    const start = parseFloat(carving.style.getPropertyValue('--size'));
    const over = () => carving.scrollWidth > carving.clientWidth + 1 || carving.scrollHeight > carving.clientHeight + 1;
    for (const namesOnly of [false, true]) {
      carving.classList.toggle('names-only', namesOnly);
      let size = start;
      carving.style.setProperty('--size', size.toFixed(2) + 'cqw');
      while (size > 1.8 && over()) {
        size -= .1;
        carving.style.setProperty('--size', size.toFixed(2) + 'cqw');
      }
      if (!over()) break;
    }
  }
}

const thumbnails = new Map<string, string>();
export function headstoneThumbnail(key: string) {
  if (!thumbnails.has(key)) thumbnails.set(key, drawHeadstone(headstones[key], key).canvas.toDataURL());
  return thumbnails.get(key)!;
}
