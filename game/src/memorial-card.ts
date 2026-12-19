import directory from '../../world/holy-rosary-memorials.json';
import { stoneAt } from './cemetery';
import './memorial-card.css';

type LifeDates = { birth?: string | null; death?: string | null };
type Match = LifeDates & { name: string; url: string; photo?: string; obituary?: string };
export type Entry = LifeDates & { text: string; surveyNote?: boolean; reported: boolean; matches: Match[] };

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function lifeDates(record: LifeDates) {
  const dates = document.createElement('dl');
  dates.className = 'life-dates';
  for (const [label, value] of [['Born', record.birth], ['Died', record.death]] as const) {
    const group = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const detail = document.createElement('dd');
    const date = value && new Date(value);
    if (date && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) {
      const time = document.createElement('time');
      time.dateTime = value;
      time.textContent = dateFormat.format(date);
      detail.append(time);
    } else {
      detail.textContent = 'Unknown';
    }
    group.append(term, detail);
    dates.append(group);
  }
  return dates;
}
type Cards = Record<string, Entry[]>;
// Survey descriptions sometimes appear in surname-first order.
const notes = new Map([
  ['unmarked', 'Unmarked grave'], ['unmarked grave', 'Unmarked grave'],
  ['empty unmarked', 'Unmarked · recorded as empty'],
  ['child unmarked', 'Unmarked child'], ['baby unmarked', 'Unmarked baby'],
  ['infant unmarked', 'Unmarked infant'], ['cross unmarked', 'Unmarked cross'],
  ['iron cross unmarked', 'Unmarked iron cross'],
  ['legible not', 'Inscription unreadable'], ['not legible', 'Inscription unreadable'],
  ['child not legible', 'Child · inscription unreadable'],
  ['baby not legible', 'Baby · inscription unreadable'],
  ['infant not legible', 'Infant · inscription unreadable'],
  ['infant nor legible', 'Infant · inscription unreadable'],
]);

function surveyLabel(raw: string) {
  const label = raw.normalize().replace(/^`|\?+/g, '').trim().replace(/\s+/g, ' ');
  const key = label.toLowerCase().replace(/\./g, '');
  const note = notes.get(key);
  if (note || !label) return { text: note || 'Name unavailable', surveyNote: true };
  const partial = label.replace(/ Not Legible$/i, '');
  return { text: raw.includes('?') || label !== partial ? partial + ' (partial name)' : label };
}

export const cards: Cards = Object.fromEntries(
  Object.entries<Entry[]>(directory).map(([key, entries]) => [
    key, entries.map(entry => ({ ...entry, ...surveyLabel(entry.text) })),
  ]),
);

type ReadEntry = (entry: Entry, marker: number[]) => void;

export function renderCard(panel: HTMLElement, key: string, close: () => void, read: ReadEntry) {
  panel.replaceChildren();
  const title = document.createElement('small');
  title.textContent = cards[key] ? 'Estimated location' : 'No names available for this stone';
  panel.append(title);
  for (const entry of cards[key] ?? []) {
    const record = document.createElement('section');
    panel.append(record);
    const label = document.createElement(entry.surveyNote ? 'small' : 'strong');
    label.textContent = entry.text;
    record.append(label);
    if (entry.birth && entry.death && !entry.matches.length) record.append(lifeDates(entry));
    if (!entry.reported) {
      const note = document.createElement('small');
      note.textContent = 'Burial unconfirmed';
      record.append(note);
    }
    for (const match of entry.matches) {
      const action = document.createElement('button');
      action.textContent = match.obituary ? 'Read obituary' : 'View memorial';
      action.setAttribute('aria-haspopup', 'dialog');
      action.onclick = () => {
        close();
        read({ ...entry, matches: [match] }, key.split(',').map(Number));
      };
      record.append(lifeDates(match));
      if (match.photo) {
        const image = new Image(60, 74);
        image.alt = '';
        image.src = 'data:image/jpeg;base64,' + match.photo;
        action.prepend(image);
      }
      record.append(action);
    }
  }
}

export function setupCards(canvas: HTMLCanvasElement, origin: () => number[] | undefined,
                           read: ReadEntry) {
  const panel = document.createElement('aside');
  panel.id = 'memorial-card';
  panel.hidden = true;
  document.body.append(panel);
  let current = '', timer = 0, hold = 0, held = false;
  function close() {
    clearTimeout(timer);
    clearTimeout(hold);
    current = '';
    panel.hidden = true;
  }
  function show(key: string, x: number, y: number) {
    current = key;
    renderCard(panel, key, close, read);
    panel.hidden = false;
    panel.scrollTop = 0;
    panel.style.left = Math.max(6, Math.min(x - 30, innerWidth - panel.offsetWidth - 6)) + 'px';
    const above = y - panel.offsetHeight - 6;
    const bottom = canvas.getBoundingClientRect().bottom;
    panel.style.top = (above >= 6 && y + 10 + panel.offsetHeight > bottom
      ? above : Math.min(y + 6, innerHeight - panel.offsetHeight - 6)) + 'px';
  }
  function target(e: PointerEvent) {
    const start = origin();
    if (!start) return '';
    const x = start[0] + Math.floor(e.offsetX * canvas.width / canvas.clientWidth);
    const y = start[1] + Math.floor(e.offsetY * canvas.height / canvas.clientHeight);
    const stone = stoneAt(x,y);
    return stone ? [stone.x,stone.y].join(',') : '';
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || e.buttons) return;
    clearTimeout(timer);
    const key = target(e);
    if (key !== current) timer = window.setTimeout(() => key ? show(key,e.clientX,e.clientY) : close(), 200);
  });
  const leave = () => {
    clearTimeout(timer);
    timer = window.setTimeout(close, 300);
  };
  canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') leave(); });
  panel.onpointerenter = () => clearTimeout(timer);
  panel.onpointerleave = leave;
  document.addEventListener('pointerdown', e => {
    held = false;
    if (!panel.contains(e.target as Node)) close();
  }, true);
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const key = target(e);
    if (key) hold = window.setTimeout(() => {
      held = true;
      show(key,e.clientX,e.clientY);
    }, 450);
  });
  canvas.addEventListener('pointerup', () => clearTimeout(hold));
  canvas.addEventListener('pointercancel', () => clearTimeout(hold));
  canvas.addEventListener('click', e => {
    if (held) e.stopImmediatePropagation();
    held = false;
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', close);
  window.addEventListener('scroll', close);
  return close;
}

export function setupArrival() {
  const dialog = document.createElement('dialog');
  dialog.id = 'arrival';
  dialog.setAttribute('aria-labelledby', 'arrival-name');
  document.body.append(dialog);

  function show(entry: Entry, walk?: () => void) {
    const actions = document.createElement('div');
    actions.className = 'reader-actions';
    if (walk) {
      const start = document.createElement('button');
      start.textContent = 'Walk to them';
      start.onclick = () => {
        dialog.close();
        walk();
      };
      actions.append(start);
    }
    const close = document.createElement('button');
    close.textContent = 'Close';
    close.autofocus = true;
    close.onclick = () => dialog.close();
    actions.append(close);
    dialog.replaceChildren();
    for (const [index, match] of entry.matches.entries()) {
      const section = document.createElement('section');
      const header = document.createElement('header');
      if (match.photo) {
        const image = new Image();
        image.alt = '';
        image.src = 'data:image/jpeg;base64,' + match.photo;
        header.append(image);
      }
      const heading = document.createElement('h2');
      if (!index) heading.id = 'arrival-name';
      heading.textContent = match.name || entry.text;
      header.append(heading, lifeDates(match));
      section.append(header);
      if (match.obituary) {
        const body = document.createElement('p');
        body.textContent = match.obituary;
        section.append(body);
      }
      dialog.append(section);
    }
    const note = document.createElement('small');
    note.textContent = entry.reported ? 'Possible match · Estimated location' : 'Possible match · Burial unconfirmed';
    actions.prepend(note);
    dialog.append(actions);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  return { dialog, show };
}
