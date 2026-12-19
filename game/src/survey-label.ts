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

export function surveyLabel(raw: string) {
  const label = raw.normalize().replace(/^`|\?+/g, '').trim().replace(/\s+/g, ' ');
  const key = label.toLowerCase().replace(/\./g, '');
  const note = notes.get(key);
  if (note || !label) return { text: note || 'Name unavailable', surveyNote: true };
  const partial = label.replace(/ Not Legible$/i, '');
  return { text: raw.includes('?') || label !== partial ? partial + ' (partial name)' : label };
}

export function reportName(entry: {text: string; surveyNote?: boolean; matches: { name: string }[]}) {
  return entry.matches[0]?.name || (entry.surveyNote ? '' : entry.text);
}

// A woman the survey records only as "Mrs." and her husband's name, with her own
// name from world/holy-rosary-own-names.json. The survey wording stays alongside it.
// birth and death are the survey's dates, which identify her entry. fixed holds a date
// the survey miscopied, where Find a Grave and the Louisiana death index agree.
export type OwnName = {
  id: string; survey: string; birth: string | null; death: string | null;
  fixed?: { birth?: string; death?: string };
  name: string; also?: string[]; unmarked?: boolean; sources: string[];
};
type Recorded = { survey?: string; unmarked?: boolean };
type SurveyDates = { birth?: string | null; death?: string | null };

export function ownName(entry: {text: string; birth?: string | null; death?: string | null}, names: OwnName[]) {
  const survey = entry.text.trim().replace(/\s+/g, ' ');
  const own = names.find(name => name.survey === survey &&
    name.birth === (entry.birth ?? null) && name.death === (entry.death ?? null));
  if (!own) return {};
  const fixed = own.fixed && { ...own.fixed, surveyDates: { birth: own.birth, death: own.death } };
  return { text: own.name, survey, unmarked: own.unmarked, also: own.also, sources: own.sources, ...fixed };
}

export const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

// "The 1997 survey gives her death as February 4, 1949." for each date it miscopied.
export function surveyDateNote(entry: SurveyDates & { surveyDates?: SurveyDates }) {
  const notes = (['birth', 'death'] as const).flatMap(field => {
    const surveyed = entry.surveyDates?.[field];
    return surveyed && surveyed !== entry[field] ? [`her ${field} as ${longDate.format(new Date(surveyed))}`] : [];
  });
  return notes.length ? `The 1997 survey gives ${notes.join(' and ')}.` : '';
}

const sites: Record<string, string> = {
  'www.findagrave.com': 'Find a Grave', 'www.vincentfuneralhome.net': 'Vincent obituary',
  'www.newspapers.com': 'Newspapers.com', 'www.lagenweb.org': 'LAGenWeb',
  'vitalrecords.sos.la.gov': 'Louisiana death index',
};

// "Find a Grave", "Find a Grave 2", "Vincent obituary" for the records behind her name.
function sourceLabels(urls: string[]) {
  const seen = new Map<string, number>();
  return urls.map(url => {
    const host = new URL(url).hostname;
    const site = sites[host] ?? host;
    const count = (seen.get(site) ?? 0) + 1;
    seen.set(site, count);
    return { url, label: count > 1 ? `${site} ${count}` : site };
  });
}

// A small line of text under a name, such as "(noted on the tombstone as …)".
export function textLine(className: string, text: string, tag = 'small') {
  const line = document.createElement(tag);
  line.className = className;
  line.textContent = text;
  return line;
}

// "Sources: Find a Grave · Vincent obituary", each opening the record in a new tab.
export function sourceLinks(entry: {sources?: string[]}, tag = 'small') {
  const line = textLine('name-sources', 'Sources: ', tag);
  for (const [index, {url, label}] of sourceLabels(entry.sources ?? []).entries()) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label;
    line.append(...index ? [' · ', link] : [link]);
  }
  return line;
}

export function recordedAs(entry: Recorded) {
  if (!entry.survey) return '';
  return `(${entry.unmarked ? 'listed in the 1997 survey' : 'noted on the tombstone'} as ${entry.survey})`;
}
