import {
  longDate, ownName, recordedAs, reportName, sourceLinks, surveyDateNote, surveyLabel, textLine, type OwnName,
} from './survey-label';
import directory from '../../world/holy-rosary-memorials.json';
import ownNames from '../../world/holy-rosary-own-names.json';
import publishedPapers from '../../world/holy-rosary-newspapers.json';
import { stoneAt } from './cemetery';
import { carvedStone, fitCarving, headstone, headstones, inscriptions, type Inscription } from './inscription';
import { renderSources, type Source } from './obituary-sources';
import './memorial-card.css';
import { reportButton } from './correction';

type LifeDates = { birth?: string | null; death?: string | null };
type Match = LifeDates & { name: string; url: string; photo?: string; obituary?: string };
export type Entry = LifeDates & {
  text: string; surveyNote?: boolean; reported: boolean; matches: Match[]; inscription?: Inscription;
  // The survey's "Mrs." wording when text holds her own name, other spellings for
  // search, the public records her name comes from and any survey dates they correct.
  survey?: string; unmarked?: boolean; also?: string[]; sources?: string[]; surveyDates?: LifeDates;
  // Verified newspaper citations for this person only, from the local research export.
  newspapers?: Source[];
};

const personName = (entry: Entry) => entry.matches[0]?.name || entry.text;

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
      time.textContent = longDate.format(date);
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
type Papers = Record<string, (Pick<Entry, 'text' | 'newspapers'> & Partial<Omit<Entry, 'matches'>>)[]>;
// Published citations cover people the directory already names. A local research
// export, ignored by git, replaces them with every verified citation.
const papers: Papers = Object.values(import.meta.glob<Papers>('../../world/generated/newspaper-sources.json',
  { eager: true, import: 'default' }))[0] ?? publishedPapers;

// Each survey line's citations join the same person on the stone; people known only
// from the survey and newspapers are added to it.
function withNewspapers(key: string, entries: Entry[]): Entry[] {
  const extra = [...(papers[key] ?? [])];
  const people = entries.map(entry => {
    const i = extra.findIndex(paper => paper.text === entry.text);
    return i < 0 ? entry : { ...entry, newspapers: extra.splice(i, 1)[0].newspapers };
  });
  return [...people, ...extra.map(paper => ({ reported: false, ...paper, matches: [] }))];
}

const published = directory as Cards;
export const cards: Cards = Object.fromEntries(
  [...new Set([...Object.keys(published), ...Object.keys(papers)])].map(key => [
    key, withNewspapers(key, published[key] ?? [])
      .map(entry => ({ ...entry, ...surveyLabel(entry.text), ...ownName(entry, ownNames as OwnName[]) })),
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

// The people carved on a reviewed stone, in survey order. The lettering keeps the
// survey's wording, so a stone recorded as "Mrs. …" still reads that way.
function carvedPeople(key: string) {
  return (cards[key] ?? []).filter(entry => reportName(entry)).map(entry => {
    const match = entry.matches[0];
    return { name: entry.survey ?? reportName(entry), birth: entry.birth ?? match?.birth, death: entry.death ?? match?.death };
  });
}

export function renderCard(panel: HTMLElement, key: string, close: () => void, read: ReadEntry) {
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
    if (entry.survey) record.append(textLine('recorded-as', recordedAs(entry)), sourceLinks(entry));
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
    if (entry.surveyDates && !entry.matches.length) record.append(textLine('survey-date', surveyDateNote(entry)));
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
    const sources = renderSources(entry, personName(entry));
    if (sources) record.append(sources);
  }
  const entries = cards[key] ?? [];
  if (headstones[key] && !entries.some(entry => entry.inscription)) {
    const view = document.createElement('button');
    view.textContent = 'View headstone';
    view.setAttribute('aria-haspopup', 'dialog');
    view.onclick = () => {
      close();
      const first = entries.find(entry => reportName(entry)) ?? entries[0];
      read(first ? { ...first, matches: [] } : { text: 'Headstone', reported: true, matches: [] },
        key.split(',').map(Number));
    };
    panel.append(view);
  }
  panel.append(reportButton(key, reportNames(key), -1, close));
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
  // Links and buttons inside the card never reach the walking canvas.
  panel.addEventListener('click', e => e.stopPropagation());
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

  function show(entry: Entry, marker: number[], walk?: () => void) {
    const key = marker.join(',');
    const carved = !entry.inscription && !entry.matches.length && headstones[key];
    const people = carved ? carvedPeople(key) : [];
    const actions = document.createElement('div');
    actions.className = 'reader-actions';
    if (walk) {
      const start = document.createElement('button');
      start.textContent = carved && !people.length ? 'Walk to this stone' : 'Walk to them';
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
    else if (carved) {
      dialog.append(carvedStone(key, people));
      if (!people.length) {
        const title = document.createElement('h2');
        title.id = 'arrival-name';
        title.className = 'stone-title';
        title.textContent = entry.text;
        dialog.append(title);
      }
      // Under the carved "Mrs. …", name each woman whose own name is known.
      for (const person of cards[key] ?? []) {
        if (!person.survey) continue;
        const caption = textLine('recorded-as stone-caption', recordedAs(person), 'div');
        const name = document.createElement('strong');
        name.textContent = person.text;
        caption.prepend(name, ' ');
        if (person.surveyDates) caption.append(textLine('survey-date', surveyDateNote(person), 'div'));
        caption.append(sourceLinks(person, 'div'));
        dialog.append(caption);
      }
    }
    if (!entry.inscription && !carved && !entry.matches.length) {
      // A person known only from the survey and newspapers keeps their own heading.
      const section = document.createElement('section');
      const header = document.createElement('header');
      const heading = document.createElement('h2');
      heading.id = 'arrival-name';
      heading.textContent = entry.text;
      header.append(heading);
      if (entry.birth && entry.death) header.append(lifeDates(entry));
      section.append(header);
      dialog.append(section);
    }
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
    const sources = renderSources(entry, personName(entry));
    if (sources) {
      const wrap = document.createElement('section');
      wrap.className = 'reader-sources';
      wrap.append(sources);
      dialog.append(wrap);
    }
    const note = document.createElement('small');
    note.textContent = entry.inscription || !entry.matches.length ? 'Holy Rosary · Stone ' + key
      : entry.reported ? 'Possible match' : 'Possible match · Burial unconfirmed';
    const selected = cards[key]?.findIndex(candidate =>
      candidate === entry || candidate.matches.includes(entry.matches[0]));
    note.append(reportButton(key, reportNames(key), selected));
    actions.prepend(note);
    dialog.append(actions);
    dialog.showModal();
    const drawn = dialog.querySelector<HTMLElement>('.stone-view');
    if (drawn) fitCarving(drawn);
    dialog.scrollTop = 0;
  }
  return { dialog, show };
}
