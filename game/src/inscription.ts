import records from '../../world/holy-rosary-inscriptions.json' with { type: 'json' };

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
