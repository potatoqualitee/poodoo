import { reportName, surveyLabel } from './survey-label';
import directory from '../../world/holy-rosary-memorials.json';
import { stoneNear } from './cemetery';
import { headstone, inscriptions, type Inscription } from './inscription';
import './memorial-card.css';
import { reportButton } from './correction';

type LifeDates = { birth?: string | null; death?: string | null };
type Match = LifeDates & { name: string; url: string; photo?: string; obituary?: string };
export type Entry = LifeDates & {
  text: string; surveyNote?: boolean; reported: boolean; matches: Match[]; inscription?: Inscription;
};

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
export const cards: Cards = Object.fromEntries(
  Object.entries<Entry[]>(directory).map(([key, entries]) => [
    key, entries.map(entry => ({ ...entry, ...surveyLabel(entry.text) })),
  ]),
);
for (const [key, inscription] of Object.entries(inscriptions)) {
  const {name, birth, death} = inscription;
  (cards[key] ??= []).push({text: name, birth, death, reported: true, matches: [], inscription});
}

type ReadEntry = (entry: Entry, marker: number[]) => void;

function reportNames(key: string) {
  return (cards[key] ?? []).map(reportName);
}

export function renderCard(panel: HTMLElement, key: string, close: () => void, read: ReadEntry,
                           walk?: (marker: number[]) => void) {
  panel.replaceChildren();
  if (!cards[key]?.length) {
    const empty = document.createElement('small');
    empty.textContent = 'No names available for this stone';
    panel.append(empty);
  }
  for (const entry of cards[key] ?? []) {
    const record = document.createElement('section');
    panel.append(record);
    const label = document.createElement(entry.surveyNote ? 'small' : 'strong');
    label.textContent = entry.text;
    record.append(label);
    if (entry.inscription) {
      const nickname = document.createElement('small');
      nickname.textContent = '(' + entry.inscription.nickname + ')';
      const view = document.createElement('button');
      view.textContent = 'View headstone';
      view.setAttribute('aria-haspopup', 'dialog');
      view.onclick = () => {
        close();
        read(entry, key.split(',').map(Number));
      };
      record.append(nickname, lifeDates(entry), view);
      continue;
    }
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
  if (walk) {
    const go = document.createElement('button');
    go.className = 'walk-here';
    go.textContent = 'Walk here';
    go.onclick = () => {
      close();
      walk(key.split(',').map(Number));
    };
    panel.append(go);
  }
  panel.append(reportButton(key, reportNames(key), -1, close));
}

// Pointer tolerance in screen pixels, converted to walking pixels per zoom.
const reach = { mouse: 10, touch: 18 };
const longPress = 450;

export function setupCards(canvas: HTMLCanvasElement, origin: () => number[] | undefined,
                           read: ReadEntry, walk?: (marker: number[]) => void,
                           highlight: (key: string) => void = () => {}) {
  const panel = document.createElement('aside');
  panel.id = 'memorial-card';
  panel.hidden = true;
  document.body.append(panel);
  let current = '', timer = 0, hold = 0, held = false;
  function close() {
    clearTimeout(timer);
    clearTimeout(hold);
    if (current) highlight('');
    current = '';
    panel.hidden = true;
  }
  function show(key: string, x: number, y: number) {
    current = key;
    highlight(key);
    renderCard(panel, key, close, read, walk);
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
    const perPixel = canvas.width / canvas.clientWidth;
    const x = start[0] + Math.floor(e.offsetX * perPixel);
    const y = start[1] + Math.floor(e.offsetY * canvas.height / canvas.clientHeight);
    const stone = stoneNear(x, y, (e.pointerType === 'touch' ? reach.touch : reach.mouse) * perPixel);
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
  // A long press opens any stone. A quick tap opens a stone that has a name;
  // a tap on grass or an unnamed stone still walks there.
  let pressed: { key: string; x: number; y: number; time: number } | undefined;
  canvas.addEventListener('pointerdown', e => {
    pressed = undefined;
    if (e.pointerType !== 'touch') return;
    const key = target(e);
    if (key) {
      pressed = { key, x: e.clientX, y: e.clientY, time: e.timeStamp };
      hold = window.setTimeout(() => {
        held = true;
        show(key,e.clientX,e.clientY);
      }, longPress);
    }
  });
  canvas.addEventListener('pointerup', e => {
    clearTimeout(hold);
    const tap = pressed;
    pressed = undefined;
    if (!tap || held || e.pointerType !== 'touch' || !cards[tap.key]?.length) return;
    if (Math.hypot(e.clientX-tap.x, e.clientY-tap.y) > 12 || e.timeStamp-tap.time > longPress) return;
    held = true;
    show(tap.key, tap.x, tap.y);
  });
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

  function show(entry: Entry, marker: number[], walk?: () => void) {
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
    if (entry.inscription) dialog.append(headstone(entry.inscription));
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
    note.textContent = entry.inscription ? 'Holy Rosary · Stone ' + marker.join(',')
      : entry.reported ? 'Possible match' : 'Possible match · Burial unconfirmed';
    const key = marker.join(',');
    const selected = cards[key]?.findIndex(candidate =>
      candidate === entry || candidate.matches.includes(entry.matches[0]));
    note.append(reportButton(key, reportNames(key), selected));
    actions.prepend(note);
    dialog.append(actions);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  return { dialog, show };
}
