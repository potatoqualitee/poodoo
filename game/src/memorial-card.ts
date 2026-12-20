import {
  dateFix, longDate, ownName, recordedAs, recordLinks, reportName, sourceLinks, surveyDateNote, surveyLabel, textLine,
  nameEvidence, surnameEvidence, type DateFix, type OwnName, type RecordLinks,
} from './survey-label';
import directory from '../../world/holy-rosary-memorials.json';
import ownNames from '../../world/holy-rosary-own-names.json';
import newspapers from '../../world/holy-rosary-newspapers.json';
import findagrave from '../../world/holy-rosary-findagrave.json';
import links from '../../world/holy-rosary-record-links.json';
import dateFixes from '../../world/holy-rosary-date-fixes.json';
import { carvedAt, laterBurials, mausoleumAt, mausoleumSection, rowWithoutStone, stoneAt, stoneNear } from './cemetery';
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
  // The years the survey gives when it has no full dates, such as ["1920", "1988"].
  years?: string[];
  // Verified newspaper citations for this person only, from the local research export.
  newspapers?: Source[];
  // A burial after the 1997 survey, placed by a Find a Grave contributor's plot note such as
  // "Section C, Row 11", with the dates as Find a Grave gives them when they are not full.
  findagrave?: string; dates?: string;
  // 'surname': matched to a reviewed stone by the family name on it in the June 2022 panoramas.
  // 'name': matched by the full name and both dates read on the stone in those panoramas.
  stone?: 'surname' | 'name';
};

const personName = (entry: Entry) => entry.matches[0]?.name || entry.text;

// "Holy Rosary · Stone 1297,1657", or the mausoleum section placed at that key.
export function placeLabel(key: string) {
  const section = mausoleumSection(key);
  if (rowWithoutStone(key)) return 'Holy Rosary · Estimated row location';
  return section ? `Holy Rosary · Mausoleum ${section}` : 'Holy Rosary · Stone ' + key;
}
const mausoleumNote = (section: string) =>
  `Section ${section} of the 1997 survey. Which building holds it is an estimate.`;

// "1997 survey: 1920 – 1988" for someone the survey gives only years.
function surveyYears(entry: Entry) {
  return !(entry.birth && entry.death) && entry.years?.length ? '1997 survey: ' + entry.years.join(' – ') : '';
}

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
// Verified newspaper citations, joined to the directory by stone and survey name.
const papers = newspapers as Papers;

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
// Later burials from Find a Grave plot notes, on unnamed stones in their row, and
// Find a Grave memorials for survey people, keyed by the survey wording and dates.
const later = laterBurials as Record<string, Omit<Entry, 'matches'>[]>;
const memorials = findagrave.links as RecordLinks[];
// Add the Find a Grave memorial to any public records the entry already has,
// unless one of them is the same memorial under another address.
const memorialId = (url: string) => url.match(/findagrave\.com\/memorial\/(\d+)/)?.[1] ?? url;
function withMemorial<T extends { sources?: string[] }>(entry: Parameters<typeof recordLinks>[0], card: T): T {
  const known = new Set((card.sources ?? []).map(memorialId));
  const extra = (recordLinks(entry, memorials).sources ?? []).filter(url => !known.has(memorialId(url)));
  return extra.length ? { ...card, sources: [...card.sources ?? [], ...extra] } : card;
}
export const cards: Cards = Object.fromEntries(
  [...new Set([...Object.keys(published), ...Object.keys(papers), ...Object.keys(later)])].map(key => [
    key, [...withNewspapers(key, published[key] ?? []), ...(later[key] ?? []).map(entry => ({ ...entry, matches: [] }))]
      .map(entry => withMemorial(entry, { ...entry, ...surveyLabel(entry.text), ...recordLinks(entry, links as RecordLinks[]),
        ...dateFix(entry, dateFixes as DateFix[]), ...ownName(entry, ownNames as OwnName[]) })),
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

// A button that closes the card and opens the reader for one person.
function readButton(label: string, open: () => void, close: () => void) {
  const button = document.createElement('button');
  button.className = 'card-action';
  button.textContent = label;
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    close();
    open();
  };
  return button;
}

// One person on the stone: name, how the survey or stone records them, dates,
// public records, then obituaries and the reader.
function personRecord(entry: Entry, marker: number[], close: () => void, read: ReadEntry) {
  const record = document.createElement('section');
  record.className = 'card-person';
  const label = document.createElement(entry.surveyNote ? 'small' : 'strong');
  if (entry.surveyNote) label.className = 'survey-note';
  label.textContent = entry.text;
  record.append(label);
  if (entry.survey) record.append(textLine('recorded-as', recordedAs(entry, true)));
  if (entry.inscription) record.append(textLine('nickname', '(' + entry.inscription.nickname + ')'));
  if (entry.inscription || (entry.birth && entry.death && !entry.matches.length)) record.append(lifeDates(entry));
  if (entry.surveyDates && !entry.matches.length) record.append(textLine('survey-date', surveyDateNote(entry)));
  if (surveyYears(entry) && !entry.matches.length) record.append(textLine('survey-years', surveyYears(entry)));
  if (entry.dates) record.append(textLine('survey-years', 'Find a Grave: ' + entry.dates));
  if (entry.stone) record.append(textLine('findagrave', (entry.findagrave ? `Find a Grave lists ${entry.findagrave}. ` : '')
    + (entry.stone === 'name' ? nameEvidence : surnameEvidence)));
  else if (entry.findagrave) record.append(textLine('findagrave', `Find a Grave lists ${entry.findagrave}. Which stone is an estimate.`));
  if (entry.sources?.length) record.append(sourceLinks(entry));
  if (!entry.reported) record.append(textLine('unconfirmed', 'Burial unconfirmed'));
  if (entry.inscription) {
    record.append(readButton('View headstone', () => read(entry, marker), close));
    return record;
  }
  for (const match of entry.matches) {
    const action = readButton(match.obituary ? 'Read obituary' : 'View memorial',
      () => read({ ...entry, matches: [match] }, marker), close);
    if (match.photo) {
      const image = new Image(60, 74);
      image.alt = '';
      image.src = 'data:image/jpeg;base64,' + match.photo;
      action.prepend(image);
      action.classList.add('with-photo');
    }
    record.append(lifeDates(match), action);
  }
  const sources = renderSources(entry, personName(entry));
  if (sources) record.append(sources);
  return record;
}

export function renderCard(panel: HTMLElement, key: string, close: () => void, read: ReadEntry,
                           walk?: (marker: number[]) => void) {
  const entries = cards[key] ?? [];
  const marker = key.split(',').map(Number);
  const head = document.createElement('header');
  head.className = 'card-head';
  head.append(textLine('card-place', placeLabel(key), 'span'),
    reportButton(key, reportNames(key), -1, close));
  panel.replaceChildren(head);
  const section = mausoleumSection(key);
  if (section) panel.append(textLine('card-note', mausoleumNote(section), 'p'));
  if (!entries.length) panel.append(textLine('card-empty', 'No names available for this stone'));
  // Named people lead; a survey note such as "Inscription unreadable" follows them
  // so it never reads as a heading over someone else's name.
  const ordered = [...entries.filter(entry => !entry.surveyNote), ...entries.filter(entry => entry.surveyNote)];
  for (const entry of ordered) panel.append(personRecord(entry, marker, close, read));
  const footer = document.createElement('footer');
  footer.className = 'card-foot';
  if (headstones[key] && !entries.some(entry => entry.inscription)) {
    footer.append(readButton('View headstone', () => {
      const first = entries.find(entry => reportName(entry)) ?? entries[0];
      read(first ? { ...first, matches: [] } : { text: 'Headstone', reported: true, matches: [] }, marker);
    }, close));
  }
  if (walk) {
    // Walking stays in the scene, so this button opens no dialog.
    const go = readButton('Walk here', () => walk(marker), close);
    go.classList.add('walk-here');
    go.removeAttribute('aria-haspopup');
    footer.append(go);
  }
  if (footer.childElementCount) panel.append(footer);
}

// Pointer tolerance in screen pixels, converted to walking pixels per zoom.
const reach = { mouse: 10, touch: 18 };
const longPress = 450;

export function setupCards(canvas: HTMLCanvasElement, origin: () => number[] | undefined,
                           read: ReadEntry, walk?: (marker: number[]) => void,
                           highlight: (key: string) => void = () => {},
                           preview: (key: string) => void = () => {}) {
  const panel = document.createElement('aside');
  panel.id = 'memorial-card';
  panel.hidden = true;
  document.body.append(panel);
  let current = '', timer = 0, hold = 0, held = false;
  function close() {
    clearTimeout(timer);
    clearTimeout(hold);
    if (current) highlight('');
    preview('');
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
    // A stone drawn in front of a mausoleum wins, then the mausoleum, then a stone nearby.
    const vault = !stoneAt(x, y) && mausoleumAt(x, y);
    if (vault) return vault;
    const stone = stoneNear(x, y, (e.pointerType === 'touch' ? reach.touch : reach.mouse) * perPixel);
    return stone ? stone.key : '';
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || e.buttons) return;
    clearTimeout(timer);
    const key = target(e);
    // Frame the stone under the pointer at once; its card follows.
    canvas.style.cursor = key ? 'pointer' : '';
    preview(key);
    if (key !== current) timer = window.setTimeout(() => key ? show(key,e.clientX,e.clientY) : close(), 200);
  });
  const leave = () => {
    clearTimeout(timer);
    timer = window.setTimeout(close, 300);
  };
  canvas.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return;
    canvas.style.cursor = '';
    preview('');
    leave();
  });
  panel.onpointerenter = () => clearTimeout(timer);
  // Links and buttons inside the card never reach the walking canvas.
  panel.addEventListener('click', e => e.stopPropagation());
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
      // Show which stone the finger landed on before the card opens.
      preview(key);
      pressed = { key, x: e.clientX, y: e.clientY, time: e.timeStamp };
      hold = window.setTimeout(() => {
        held = true;
        show(key,e.clientX,e.clientY);
      }, longPress);
    }
  });
  canvas.addEventListener('pointerup', e => {
    clearTimeout(hold);
    if (e.pointerType === 'touch') preview('');
    const tap = pressed;
    pressed = undefined;
    if (!tap || held || e.pointerType !== 'touch' || !cards[tap.key]?.length) return;
    if (Math.hypot(e.clientX-tap.x, e.clientY-tap.y) > 12 || e.timeStamp-tap.time > longPress) return;
    held = true;
    show(tap.key, tap.x, tap.y);
  });
  canvas.addEventListener('pointercancel', () => {
    clearTimeout(hold);
    preview('');
  });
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
    const carved = !entry.inscription && !entry.matches.length && carvedAt(key) && headstones[key];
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
      // Under the carved "Mrs. …", name each woman whose own name is known, and
      // link the public records of anyone else on the stone.
      for (const person of cards[key] ?? []) {
        if (!person.survey && !person.sources?.length && !person.stone) continue;
        const caption = textLine('recorded-as stone-caption', recordedAs(person), 'div');
        const name = document.createElement('strong');
        name.textContent = person.text;
        caption.prepend(name, ' ');
        if (person.stone) caption.append(textLine('findagrave', person.stone === 'name' ? nameEvidence : surnameEvidence, 'div'));
        else if (person.findagrave) caption.append(textLine('findagrave',
          `Find a Grave lists ${person.findagrave}. Which stone is an estimate.`, 'div'));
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
      if (entry.findagrave && rowWithoutStone(key)) {
        header.append(textLine('findagrave', `Find a Grave lists ${entry.findagrave}. No individual stone is mapped here.`, 'p'));
      }
      if (entry.birth && entry.death) header.append(lifeDates(entry));
      else if (surveyYears(entry)) header.append(textLine('survey-years', surveyYears(entry), 'div'));
      if (entry.sources?.length) header.append(sourceLinks(entry, 'div'));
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
    note.textContent = entry.inscription || !entry.matches.length
      ? placeLabel(key) + (mausoleumSection(key) ? ' · building estimated' : '')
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
