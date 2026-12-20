export const surnameEvidence = 'Matched by family name only in June 2022 Street View. The full name was not read.';
export const nameEvidence = 'Matched by the name and dates on this stone in June 2022 Street View.';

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
type SurveyEntry = { text: string; birth?: string | null; death?: string | null };
type SurveyRecord = { survey: string; birth: string | null; death: string | null };

// The record for exactly this survey line: same wording and the same survey dates.
function recordFor<T extends SurveyRecord>(entry: SurveyEntry, records: T[]) {
  const survey = entry.text.trim().replace(/\s+/g, ' ');
  return records.find(record => record.survey === survey &&
    record.birth === (entry.birth ?? null) && record.death === (entry.death ?? null));
}

// Public records for someone who shares a stone with a restored own name, from
// world/holy-rosary-record-links.json: her Find a Grave memorial lists them as family
// and their own memorial gives the survey's dates.
export type RecordLinks = SurveyRecord & { sources: string[] };
export function recordLinks(entry: SurveyEntry, links: RecordLinks[]) {
  const found = recordFor(entry, links);
  return found ? { sources: found.sources } : {};
}

// A date the survey miscopied for someone else, from world/holy-rosary-date-fixes.json:
// Find a Grave and the Louisiana death index agree on it, or the headstone photo after 1975.
export type DateFix = SurveyRecord & { fixed: { birth?: string; death?: string }; sources: string[] };
export function dateFix(entry: SurveyEntry, fixes: DateFix[]) {
  const found = recordFor(entry, fixes);
  return found ? { ...found.fixed, surveyDates: { birth: found.birth, death: found.death }, sources: found.sources } : {};
}

export function ownName(entry: SurveyEntry, names: OwnName[]) {
  const own = recordFor(entry, names);
  if (!own) return {};
  const fixed = own.fixed && { ...own.fixed, surveyDates: { birth: own.birth, death: own.death } };
  return { text: own.name, survey: own.survey, unmarked: own.unmarked, also: own.also, sources: own.sources, ...fixed };
}

export const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

// "The 1997 survey gives her death as February 4, 1949." for each date it miscopied.
// A restored own name is hers; anyone else's note reads "the birth".
export function surveyDateNote(entry: SurveyDates & { surveyDates?: SurveyDates; survey?: string }) {
  const whose = entry.survey ? 'her' : 'the';
  const notes = (['birth', 'death'] as const).flatMap(field => {
    const surveyed = entry.surveyDates?.[field];
    return surveyed && surveyed !== entry[field] ? [`${whose} ${field} as ${longDate.format(new Date(surveyed))}`] : [];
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
// The memorial card hides the label and separators and draws each link as a pill.
export function sourceLinks(entry: {text?: string; sources?: string[]}, tag = 'small') {
  const line = textLine('name-sources', '', tag);
  line.append(textLine('sources-label', 'Sources: ', 'span'));
  for (const [index, {url, label}] of sourceLabels(entry.sources ?? []).entries()) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.referrerPolicy = 'no-referrer';
    link.textContent = label;
    link.title = label + ' (opens in a new tab)';
    // Two people on one card can both have "Find a Grave"; the name tells them apart.
    if (entry.text) link.setAttribute('aria-label', `${label} for ${entry.text} (opens in a new tab)`);
    if (index) line.append(textLine('sources-separator', ' · ', 'span'));
    line.append(link);
  }
  return line;
}

// "(noted on the tombstone as Mrs. …)", or without parentheses as a sentence.
export function recordedAs(entry: Recorded, sentence = false) {
  if (!entry.survey) return '';
  const text = `${entry.unmarked ? 'listed in the 1997 survey' : 'noted on the tombstone'} as ${entry.survey}`;
  return sentence ? text[0].toUpperCase() + text.slice(1) : `(${text})`;
}
