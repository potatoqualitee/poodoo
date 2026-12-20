import type { Entry } from './memorial-card';
import { headstones, headstoneThumbnail } from './inscription';
import { hasSources } from './obituary-sources';
import { nameEvidence, recordedAs, sourceLinks, surnameEvidence, textLine } from './survey-label';
import { placed, rowWithoutStone } from './cemetery';

export type Memorial = { name: string; marker: number[]; stop: number[]; entry: Entry };
type Survey = Record<string, Entry[]>;

export function surveyDirectory(cards: Survey): Memorial[] {
  const people: Memorial[] = [];
  for (const [key, entries] of Object.entries(cards)) {
    const marker = key.split(',').map(Number);
    if (marker.length !== 2 || !marker.every(Number.isFinite)) continue;
    for (const entry of entries) {
      if (entry.surveyNote && !entry.matches.length) continue;
      const name = entry.text.trim();
      if ((!entry.reported && !hasSources(entry)) || !name || !/\p{L}/u.test(name)) continue;
      // The marker is the stone's key; walk to where the stone is drawn.
      people.push({ entry, name, marker, stop: placed(marker).map(n => n/16) });
    }
  }
  return people.sort((a,b) => a.name.localeCompare(b.name));
}

export function hasPhotoAndObituary(entry: Entry) {
  return entry.matches.some(match => match.photo?.trim() && match.obituary?.trim());
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function setupDirectory(cards: Survey, preview: (entry: Entry, marker: number[], walk: () => void) => void, pause: () => number[], visit: (person: Memorial) => void) {
  const button = document.querySelector<HTMLButtonElement>('#find-person')!;
  const dialog = document.querySelector<HTMLDialogElement>('#directory')!;
  const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!;
  const withMedia = dialog.querySelector<HTMLInputElement>('#with-media')!;
  const results = dialog.querySelector<HTMLElement>('#matches')!;
  const indexed = surveyDirectory(cards).map(person => ({
    person,
    key: normalize([person.name, person.entry.inscription?.nickname, person.entry.survey, ...person.entry.also ?? [],
      ...person.entry.matches.map(m => m.name)].join(' ')),
    hasMedia: hasPhotoAndObituary(person.entry),
    metres: 0,
  }));
  let limit = 40;
  function filter() {
    const words = normalize(input.value).split(' ');
    const matches = indexed.filter(({key, hasMedia}) =>
      (!withMedia.checked || hasMedia) && words.every(word => key.includes(word)));
    results.replaceChildren();

    for (const {person,metres} of matches.slice(0,limit)) {
      const row = document.createElement('div');
      const match = document.createElement('button');
      match.className = 'walk-to';
      match.textContent = 'Walk to ' + person.name;
      if (person.entry.survey) match.append(textLine('recorded-as', recordedAs(person.entry)));
      const area = document.createElement('small');
      area.textContent = metres + ' m away';
      if (person.entry.matches.length) {
        area.textContent += ' · Obituary available';
        match.dataset.obituary = 'true';
      }
      if (!person.entry.reported) area.textContent += ' · Burial unconfirmed';
      if (person.entry.stone === 'surname') area.textContent += ' · ' + surnameEvidence;
      if (person.entry.stone === 'name') area.textContent += ' · ' + nameEvidence;
      if (person.entry.findagrave && rowWithoutStone(person.marker.join(','))) {
        area.textContent += ' · ' + person.entry.findagrave + ' · Row estimate only. No individual stone mapped.';
      }
      match.append(area);
      const record = person.entry.matches.find(m => m.photo && m.obituary)
        ?? person.entry.matches.find(m => m.photo);
      const stone = person.entry.inscription;
      const key = person.marker.join(',');
      const carved = headstones[key] ? key : undefined;
      if (record?.photo || stone || carved) {
        const open = document.createElement('button');
        open.className = 'preview-person';
        open.title = stone || !record?.photo ? 'View headstone' : 'View photo and obituary';
        open.setAttribute('aria-label', open.title + ' for ' + person.name);
        open.setAttribute('aria-haspopup', 'dialog');
        open.onclick = () => {
          const entry = record?.photo ? { ...person.entry, matches: [record] }
            : carved ? { ...person.entry, matches: [] } : person.entry;
          preview(entry, person.marker, () => {
            dialog.close();
            visit({ ...person, entry });
          });
        };
        if (stone) {
          const thumbnail = document.createElement('span');
          thumbnail.className = 'headstone-preview ' + stone.design;
          open.append(thumbnail);
        } else if (record?.photo) {
          const portrait = new Image(48, 60);
          portrait.alt = '';
          portrait.loading = 'lazy';
          portrait.onerror = () => open.remove();
          portrait.src = 'data:image/jpeg;base64,' + record.photo;
          open.append(portrait);
        } else if (carved) {
          const thumbnail = new Image(66, 47);
          thumbnail.alt = '';
          thumbnail.className = 'headstone-preview';
          thumbnail.src = headstoneThumbnail(carved);
          open.append(thumbnail);
        }
        row.append(open);
      }
      match.onclick = () => {
        dialog.close();
        visit(person);
      };
      row.append(match);
      // Links can't sit inside the walk button, so their sources get their own line.
      if (person.entry.sources?.length) row.append(sourceLinks(person.entry));
      results.append(row);
    }
    if (matches.length > limit) {
      const more = document.createElement('button');
      more.textContent = 'Show more';
      more.onclick = () => {
        const next = limit;
        limit += 40;
        filter();
        results.children[next].querySelector<HTMLButtonElement>('.walk-to')!.focus();
      };
      results.append(more);
    }
    if (!results.childElementCount) results.textContent = 'No matching names';
  }
  button.onclick = () => {
    const [x,y] = pause();
    for (const item of indexed) {
      const [u,v] = item.person.stop;
      item.metres = Math.round(Math.hypot(u-x,v-y)*2);
    }
    indexed.sort((a,b) => a.metres-b.metres);
    input.value = '';
    refresh();
    dialog.showModal();
  };
  function refresh() {
    limit = 40;
    results.scrollTop = 0;
    filter();
  }
  input.oninput = refresh;
  withMedia.onchange = refresh;
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing && results.childElementCount === 1) {
      event.preventDefault();
      results.querySelector<HTMLButtonElement>('.walk-to')?.click();
    }
  };
  dialog.querySelector<HTMLButtonElement>('#close-directory')!.onclick = () => dialog.close();
  return { button, dialog };
}
