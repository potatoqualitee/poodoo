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
