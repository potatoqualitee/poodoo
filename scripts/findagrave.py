"""Read a Find a Grave memorial export, or search pages copied by hand, into a private table.

The owner saves a memorial export (.csv with memorial IDs and links) or copies the
text of the cemetery's memorial search into .txt files in
review/holy-rosary-db/findagrave/. Nothing is fetched: Find a Grave's terms rule out
automated collection. An export replaces copied pages. The folder gets

  findagrave.csv     one row per memorial, raw readings beside normalised values
  findagrave.sqlite  the same rows, page coverage and survey comparisons
  coverage.txt       pages read, pages still missing and parsing problems

Copied text carries no memorial IDs, so only an export can supply links.
Plot info is whatever a contributor typed. Treat it as a clue, never a location.

Run from the default folder, the script also writes world/holy-rosary-findagrave.json:
burials after the survey with a section and row, placed on unnamed stones in that row
or at their mausoleum section's key, and Find a Grave links for survey people.

Run: node scripts/python.mjs -m scripts.findagrave
"""
from __future__ import annotations

import csv
import re
import sqlite3
import sys
import unicodedata
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / 'review' / 'holy-rosary-db' / 'findagrave'
MEMORIALS = ROOT / 'review' / 'memorials.sqlite'
EXPORT_HEADER = 'memorial_id,name,birth,death,plot,veteran,flowers,grave_photo,url'

MONTHS = {m: i for i, m in enumerate(
    'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(), 1)}
DATE = r'(?:unknown|(?:\d{1,2} )?(?:[A-Z][a-z]{2}|\?\?\?) \d{4}|\d{4}|\d{1,2} [A-Z][a-z]{2})'
LIFE = re.compile(rf'^({DATE}) – ({DATE})?$')
NO_DATES = 'Birth and death dates unknown.'
FLAGS = {
    'No grave photo': 'no_photo',
    'Recently Deceased': 'recent',
    'VVeteran': 'veteran',
    'Flowers have been left.': 'flowers',
    'Sponsored': 'sponsored',
    'Cenotaph': 'cenotaph',
    'Famous': 'famous',
}
START = 'Skip past search results'
STOP = 'Not finding the correct memorial'
TITLES = {'dr', 'pvt', 'pfc', 'mrs', 'mr', 'maj', 'col', 'cpl', 'sgt', 'corp', 'a1c',
          'cwo', 'en3', 'amn', 'rev', 'ms', 'miss', 'capt', 'lt', 'spc', 'sp4', 'cpt'}
SUFFIXES = {'jr', 'sr', 'ii', 'iii', 'iv', 'v'}
COLUMNS = ['key', 'memorial_id', 'url', 'page', 'name', 'given', 'surnames', 'nickname', 'birth', 'death',
           'dates_raw', 'plot_raw', 'plot_kind', 'section', 'row', 'column',
           'no_photo', 'recent', 'veteran', 'flowers', 'sponsored', 'cenotaph', 'famous',
           'file']


def iso(text: str | None) -> str:
    """'31 Aug 1927' -> '1927-08-31', 'Dec 2009' -> '2009-12', '1898' -> '1898'.
    Anything without a readable year ('unknown', '8 Sep') becomes ''."""
    if not text or text == 'unknown':
        return ''
    parts = text.split()
    if not re.fullmatch(r'\d{4}', parts[-1]):
        return ''
    year = parts[-1]
    if len(parts) >= 2 and parts[-2] in MONTHS:
        month = f'{year}-{MONTHS[parts[-2]]:02d}'
        return f'{month}-{int(parts[0]):02d}' if len(parts) == 3 else month
    return year


def fold(text: str) -> str:
    text = unicodedata.normalize('NFKD', text)
    return ''.join(ch for ch in text if not unicodedata.combining(ch)).lower()


def split_name(name: str) -> tuple[str, list[str], str]:
    """Given name, remaining name words (middle and surnames) and nickname."""
    nickname = ' / '.join(re.findall(r'[“"]([^”"]*)[”"]', name))
    plain = re.sub(r'[“"][^”"]*[”"]', ' ', name)
    words = [w for w in re.split(r'[\s,]+', plain) if w]
    while words and fold(words[0]).strip('.') in TITLES and len(words) > 1:
        words.pop(0)
    while words and fold(words[-1]).strip('.') in SUFFIXES and len(words) > 1:
        words.pop()
    if len(words) == 1:  # a surname alone, as for some infants
        return '', words, nickname
    return (words[0] if words else ''), words[1:], nickname


def parse_plot(raw: str) -> dict:
    """Section, row and column where a contributor's note gives them plainly."""
    text = re.sub(r'^Plot:\s*', '', raw.strip())
    low = text.lower()
    out = {'plot_kind': '', 'section': '', 'row': '', 'column': ''}
    if 'catacomb' in low:
        out['plot_kind'] = 'catacomb'
    elif 'maus' in low:
        out['plot_kind'] = 'mausoleum'
    compact = re.fullmatch(r'([A-P])\s*-?\s*(\d{1,2})', text)
    section = re.search(r'\bSec(?:tion)?\.?[:\s]+([A-P])\b', text)
    row = re.search(r'\bRow[:\s]+([A-Z0-9]+)\b', text)
    column = re.search(r'\bColumn\s*(\d+)', text)
    if compact:
        out['section'], out['row'] = compact.group(1), compact.group(2)
    else:
        out['section'] = section.group(1) if section else ''
        out['row'] = row.group(1) if row and section else ''
        out['column'] = column.group(1) if column and section else ''
    if out['section'] and not out['plot_kind']:
        out['plot_kind'] = 'ground'
    return out


def parse(text: str, file: str = '') -> tuple[list[dict], set[int], list[str]]:
    """Memorial rows, page numbers seen and lines that could not be placed."""
    lines = [ln.strip() for ln in text.replace('\r\n', '\n').split('\n')]
    if START in lines:
        lines = lines[lines.index(START) + 1:]
    for i, ln in enumerate(lines):
        if ln.startswith(STOP):
            lines = lines[:i]
            break
    rows, pages, problems = [], set(), []
    page, pending = 0, []
    i = 0
    while i < len(lines):
        ln = lines[i]
        i += 1
        if not ln:
            continue
        m = re.fullmatch(r'Page (\d+)', ln)
        if m:
            page = int(m.group(1))
            pages.add(page)
            if pending:
                problems.append(f'page {page}: stray {pending!r}')
                pending = []
            continue
        if ln.startswith('Scroll up to see more') or ln.startswith('Are you a close relative'):
            continue
        life = LIFE.match(ln)
        if not (life or ln == NO_DATES):
            pending.append(ln)
            continue
        flags = {v: 0 for v in FLAGS.values()}
        names = []
        for p in pending:
            if p in FLAGS:
                flags[FLAGS[p]] = 1
            else:
                names.append(p)
        pending = []
        if len(names) != 1:
            problems.append(f'page {page}: expected one name before {ln!r}, got {names!r}')
            if not names:
                continue
        name = names[-1]
        plot_raw = ''
        while i < len(lines) and not lines[i]:
            i += 1
        if i < len(lines) and lines[i].startswith('Plot info:'):
            plot_raw = lines[i][len('Plot info:'):].strip()
            i += 1
        given, rest, nickname = split_name(name)
        birth_raw, death_raw = (life.group(1), life.group(2) or '') if life else ('', '')
        row = {
            'memorial_id': '', 'url': '',
            'page': page, 'name': name, 'given': given, 'surnames': ' '.join(rest),
            'nickname': nickname, 'birth': iso(birth_raw), 'death': iso(death_raw),
            'dates_raw': ln, 'plot_raw': plot_raw, 'file': file, **flags,
            **(parse_plot(plot_raw) if plot_raw else
               {'plot_kind': '', 'section': '', 'row': '', 'column': ''}),
        }
        row['key'] = '|'.join([fold(name), ln, plot_raw])
        rows.append(row)
    if pending:
        problems.append(f'end: stray {pending!r}')
    return rows, pages, problems


def read_export(path: Path) -> list[dict]:
    """Rows of a cemetery memorial export: memorial_id, name, birth, death, plot,
    veteran, flowers, grave_photo and url, with dates as Find a Grave prints them."""
    rows = []
    with open(path, encoding='utf-8-sig', newline='') as fh:
        for raw in csv.DictReader(fh):
            url = raw['url'].strip()
            if not url.startswith(f"https://www.findagrave.com/memorial/{raw['memorial_id']}/"):
                url = ''
            birth, death = raw['birth'].strip(), raw['death'].strip()
            dates = NO_DATES if NO_DATES in (birth, death) else f"{birth or 'unknown'} – {death or 'unknown'}"
            plot_raw = raw['plot'].strip()
            given, rest, nickname = split_name(raw['name'].strip())
            rows.append({
                'key': 'memorial ' + raw['memorial_id'], 'memorial_id': raw['memorial_id'], 'url': url,
                'page': '', 'name': raw['name'].strip(), 'given': given, 'surnames': ' '.join(rest),
                'nickname': nickname, 'birth': iso(birth), 'death': iso(death), 'dates_raw': dates,
                'plot_raw': plot_raw, 'file': path.name,
                'no_photo': int(raw['grave_photo'] == 'N'), 'recent': 0,
                'veteran': int(raw['veteran'] == 'Y'), 'flowers': int(raw['flowers'] == 'Y'),
                'sponsored': 0, 'cenotaph': 0, 'famous': 0,
                **(parse_plot(plot_raw) if plot_raw else
                   {'plot_kind': '', 'section': '', 'row': '', 'column': ''}),
            })
    return rows


def survey_matches(rows: list[dict], memorials: Path) -> list[dict]:
    """Survey entries with the same full death date, given name and a shared surname."""
    if not memorials.exists():
        return []
    with closing(sqlite3.connect(memorials)) as db:
        entries = db.execute(
            "SELECT id, section, row_number, first_name, last_name, birth, death "
            "FROM entries WHERE source='survey' AND length(death)=10").fetchall()
    by_death: dict[str, list] = {}
    for e in entries:
        by_death.setdefault(e[6], []).append(e)
    out = []
    for r in rows:
        if len(r['death']) != 10 or not r['given']:
            continue
        words = {fold(w).strip('.') for w in r['surnames'].split()}
        hits = [e for e in by_death.get(r['death'], [])
                if e[3] and fold(e[3].split()[0]) == fold(r['given'])
                and e[4] and fold(e[4].split()[-1]) in words]
        for e in hits:
            birth_ok = not (len(r['birth']) == 10 and e[5] and len(e[5]) == 10
                            and e[5] != r['birth'])
            out.append({'key': r['key'], 'survey_id': e[0], 'survey_section': e[1],
                        'survey_row': e[2] or '', 'birth_agrees': int(birth_ok),
                        'unique': int(len(hits) == 1)})
    return out


def cell(value):
    """Contributors type names and plot notes, so a spreadsheet must not run them."""
    if isinstance(value, str) and value[:1] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + value
    return value


def build(folder: Path = FOLDER, memorials: Path = MEMORIALS) -> dict:
    files = sorted(f for f in folder.glob('*.txt') if f.name != 'coverage.txt')
    # Only files with the export's own header count; worklists and notes in the folder do not.
    exports = sorted(f for f in folder.glob('*.csv') if f.name != 'findagrave.csv'
                     and f.read_text(encoding='utf-8-sig').split('\n', 1)[0].strip() == EXPORT_HEADER)
    # A full export has memorial IDs and links, so it replaces the hand-copied pages.
    if exports:
        files = exports
    # Find a Grave holds some identical duplicate memorials, so a repeat within one
    # paste is kept. Across pastes the larger number of copies wins.
    seen: dict[str, list[dict]] = {}
    pages: set[int] = set()
    problems: list[str] = []
    for f in files:
        if f.suffix == '.csv':
            rows, got, issues = read_export(f), set(), []
        else:
            rows, got, issues = parse(f.read_text(encoding='utf-8'), f.name)
        pages |= got
        problems += [f'{f.name}: {p}' for p in issues]
        here: dict[str, list[dict]] = {}
        for r in rows:
            here.setdefault(r['key'], []).append(r)
        for key, copies in here.items():
            if len(copies) > len(seen.get(key, [])):
                seen[key] = copies
    rows = []
    for key, copies in seen.items():
        for n, r in enumerate(copies, 1):
            rows.append({**r, 'key': key if n == 1 else f'{key}|copy {n}'})
    rows.sort(key=lambda r: (r['page'], r['key']))
    matches = survey_matches(rows, memorials)

    with open(folder / 'findagrave.csv', 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, COLUMNS)
        w.writeheader()
        w.writerows({k: cell(v) for k, v in r.items()} for r in rows)
    target = folder / 'findagrave.sqlite'
    target.unlink(missing_ok=True)
    with closing(sqlite3.connect(target)) as db, db:
        db.execute(f"CREATE TABLE memorials ({', '.join(c + ' TEXT' for c in COLUMNS)}, "
                   "PRIMARY KEY(key))")
        db.executemany(f"INSERT INTO memorials VALUES ({','.join('?' * len(COLUMNS))})",
                       [[r[c] for c in COLUMNS] for r in rows])
        db.execute("CREATE TABLE pages (page INTEGER PRIMARY KEY)")
        db.executemany("INSERT INTO pages VALUES (?)", [(p,) for p in sorted(pages)])
        db.execute("CREATE TABLE survey_matches (key TEXT, survey_id TEXT, survey_section TEXT, "
                   "survey_row TEXT, birth_agrees INTEGER, \"unique\" INTEGER)")
        db.executemany("INSERT INTO survey_matches VALUES (?,?,?,?,?,?)",
                       [[m[k] for k in ('key', 'survey_id', 'survey_section', 'survey_row',
                                        'birth_agrees', 'unique')] for m in matches])
        db.execute("""CREATE VIEW plot_agreement AS
            SELECT m.survey_section, f.section AS fag_section, m.survey_row, f.row AS fag_row,
                   f.plot_kind, f.plot_raw, m.survey_id, f.key
            FROM survey_matches m JOIN memorials f ON f.key = m.key
            WHERE m."unique" = 1 AND m.birth_agrees = 1 AND f.plot_raw <> ''""")

    total = max(pages) if pages else 0
    missing = [p for p in range(1, total + 1) if p not in pages]
    unique = [m for m in matches if m['unique'] and m['birth_agrees']]
    with_plot = {r['key'] for r in rows if r['section']}
    compared = [m for m in unique if m['key'] in with_plot]
    by_key = {r['key']: r for r in rows}
    same = [m for m in compared if by_key[m['key']]['section'] == m['survey_section']
            and (by_key[m['key']]['row'] == m['survey_row']
                 or m['survey_section'] in 'EFGH')]
    stats = {
        'files': len(files), 'exports': len(exports), 'memorials': len(rows), 'pages': len(pages),
        'missing_pages': missing, 'problems': problems,
        'with_plot': sum(1 for r in rows if r['plot_raw']),
        'with_section': len(with_plot),
        'survey_matches': len(unique), 'plot_compared': len(compared),
        'plot_agrees': len(same),
    }
    with open(folder / 'coverage.txt', 'w', encoding='utf-8') as fh:
        fh.write(report(stats))
    return stats


WORLD = ROOT / 'world'
PUBLISHED = WORLD / 'holy-rosary-findagrave.json'
MAUSOLEUMS = 'EFGH'
HEADSTONES = ROOT / 'review' / 'holy-rosary-headstones'
PANORAMAS = '2022-06'  # When the reviewed Holy Rosary panoramas were taken.
# Public walk keys awaiting independent confirmation of the occupants or location.
# Keep them in candidate counts so a hold cannot make another stone look unique.
SURNAME_HOLDS = {'1820,819', '2013,1572', '2035,1536'}


def in_survey(r: dict, survey: list) -> bool:
    """A survey entry with the same names and the same full birth or death date, or in
    the same section and row. The game already shows that person from the survey."""
    words = {fold(w).strip('.') for w in r['surnames'].split()}
    for _, section, row, first, last, birth, death in survey:
        if not (first and last and r['given']) or fold(first.split()[0]) != fold(r['given']):
            continue
        if fold(last.split()[-1]) not in words:
            continue
        if ((len(r['death']) == 10 and r['death'] == death)
                or (len(r['birth']) == 10 and r['birth'] == birth)
                or (section == r['section'] and (row or '') == r['row'])):
            return True
    return False


def newcomers(rows: list[dict], survey: list) -> list[dict]:
    """Burials after the January 1997 survey with a section and row, not in the survey.
    Earlier deaths missing from the survey are usually a spelling or date the survey
    reads differently, so they stay out rather than appear twice."""
    return [r for r in rows if r['section'] and r['row'] and r['death'] >= '1997'
            and (r['plot_kind'] == 'ground' or r['section'] in MAUSOLEUMS)
            and not in_survey(r, survey)]


def last_name(text: str) -> str:
    """The last word of a name that is not a suffix such as Jr. or III, folded."""
    words = [fold(w).strip('.,') for w in text.replace('-', ' ').split()]
    words = [w for w in words if w and w not in SUFFIXES]
    return words[-1] if words else ''


def family(r: dict) -> str:
    """The family name a headstone carries: the last of the memorial's surnames."""
    return last_name(r['surnames'])


def readings(rows: list[dict], stones: set, checks: dict, views: dict) -> dict[str, dict]:
    """Stone key -> {'names': family names, 'panels': name panels} from the June 2022
    panorama review. Only high or medium lines whose plot is trusted, as for recipes."""
    from scripts.headstone_recipes import checked, duplicate, offset, trust
    out: dict[str, dict] = {}
    for row in rows:
        key, notes = row.get('key'), row.get('notes') or ''
        if key not in stones or not row.get('surname') or row.get('confidence') not in trust:
            continue
        check = checks.get(str(row.get('pano')))
        if duplicate.search(notes) or (offset(check, views.get((key, row.get('pano'))))
                                       and row.get('batch') not in check.get('corrected', [])
                                       and not checked.search(notes)):
            continue
        names = {fold(n).strip(' .,?') for n in re.split(r'[/&,]| and ', row['surname'])} - {''}
        seen = out.setdefault(key, {'names': names, 'panels': 0})
        if seen['names'] != names:
            seen['names'] = set()  # Two readings disagree: no family name for this stone.
        seen['panels'] = max(seen['panels'], int(row.get('panels') or 1))
    return {k: v for k, v in out.items() if v['names']}


def by_surname(rows: list[dict], survey: list, read: dict, where: dict, here: dict,
               shared: dict) -> dict[str, list[dict]]:
    """Stone key -> later burials matched to it by the family name on the stone alone.
    A candidate died from 1997 on, is not in the survey, is no cenotaph and has no plot
    note that points elsewhere: a section and row must be the stone's own row, and off
    the survey's rows any note but a lettered section, catacomb or mausoleum fits. A
    stone (a shared monument counts once) takes its candidates only when they fit the
    name panels the survey's named people leave free, and nobody is a
    candidate for two stones. Only people who died before the June 2022 panoramas are
    placed. Everything else stays where it was."""
    groups: dict[str, list[str]] = {}
    for key in read:
        groups.setdefault(min([key, *([shared[key]] if shared.get(key) in read else [])]), []).append(key)
    found: dict[str, list[dict]] = {}
    owners: dict[str, int] = {}
    for first, keys in groups.items():
        names = set().union(*(read[k]['names'] for k in keys))
        rows_here = {where.get(k) for k in keys}
        free = max(read[k]['panels'] for k in keys) - sum(
            1 for k in keys for text in here.get(k, []) if fold(text) not in {'unmarked', 'not legible'})
        cands = []
        for r in rows:
            if r['death'] < '1997' or int(r['cenotaph'] or 0) or family(r) not in names or in_survey(r, survey):
                continue
            if r['section']:
                if r['plot_kind'] != 'ground' or (r['section'], r['row']) not in rows_here:
                    continue
            elif r['plot_kind'] or (r['plot_raw'] and rows_here != {None}):
                continue
            cands.append(r)
            owners[r['key']] = owners.get(r['key'], 0) + 1
        # A combined memorial cannot safely be counted as one name panel.
        if SURNAME_HOLDS.intersection(keys) or any('&' in r['name'] for r in cands):
            continue
        # Later deaths still count against the panels, but the panoramas cannot show them.
        shown = [r for r in cands if r['death'][:4] < PANORAMAS[:4] or r['death'][:7] <= PANORAMAS]
        if shown and len(cands) <= free:
            found[first] = shown
    return {k: v for k, v in found.items() if all(owners[r['key']] == 1 for r in v)}


def by_name(rows: list[dict], survey: list, read: list[dict], where: dict) -> dict[str, list[dict]]:
    """Stone key -> the later burial whose full name and both dates were read on it.
    Exactly one memorial must agree on given name, family name, birth and death. The
    person died from 1997 until the panoramas, is not in the survey and is no cenotaph,
    and a plot note with a section and row must be the stone's own row."""
    found: dict[str, list[dict]] = {}
    for line in read:
        if line.get('confidence') not in ('high', 'medium'):
            continue
        given, last = fold(line['given'].split()[0]), fold(line['family'])
        hits = [r for r in rows if family(r) == last and r['given'] and fold(r['given']) == given
                and r['birth'] == line['birth'] and r['death'] == line['death']]
        if len(hits) != 1:
            continue
        r = hits[0]
        if not ('1997' <= r['death'] and r['death'][:7] <= PANORAMAS) or int(r['cenotaph'] or 0) \
                or in_survey(r, survey) or r['plot_kind'] in ('catacomb', 'mausoleum'):
            continue
        if r['section'] and where.get(line['key']) not in (None, (r['section'], r['row'])):
            continue
        found.setdefault(line['key'], []).append(r)
    return found


def plot_label(r: dict) -> str:
    parts = [f"Section {r['section']}", f"Row {r['row']}"]
    if r['column']:
        parts.append(f"Column {r['column']}")
    return ', '.join(parts)


def entry(r: dict, stone: str = '') -> dict:
    """A card entry. stone='surname' marks a stone matched by its family name,
    stone='name' one matched by the full name and dates read on it."""
    out = {'text': r['name'], 'reported': True}
    if r.get('url'):
        out['sources'] = [r['url']]
    if len(r['birth']) == 10 and len(r['death']) == 10:
        out.update(birth=r['birth'], death=r['death'])
    else:
        out['dates'] = r['dates_raw']
    if r['section'] and r['row']:
        out['findagrave'] = plot_label(r)
    if stone:
        out['stone'] = stone
    return out


def place(people: list[dict], lines: dict, taken: set, sections: dict) -> tuple[dict, list]:
    """Stone key -> entries. A mausoleum section's people share its building's key.
    In a ground row people take the row's unnamed stones, spread evenly in order of
    death like the survey's own estimates; a full row shares its stones."""
    output, skipped = {}, []
    by_row: dict[tuple, list] = {}
    for r in people:
        if r['section'] in MAUSOLEUMS:
            output.setdefault(sections[r['section']]['key'], []).append(entry(r))
        elif r['row'].isdigit() and lines.get((r['section'], int(r['row']) - 1)):
            by_row.setdefault((r['section'], int(r['row']) - 1), []).append(r)
        else:
            skipped.append(r)
    for line, group in sorted(by_row.items()):
        stones = [f'{px},{py}' for py, px in lines[line]]
        free = [k for k in stones if k not in taken] or stones
        group.sort(key=lambda r: (r['death'], r['name']))
        for j, r in enumerate(group):
            output.setdefault(free[int((j + .5) * len(free) / len(group))], []).append(entry(r))
    return output, skipped


def link_survey(rows: list[dict], survey: list) -> dict[str, str]:
    """Survey line -> memorial URL. Names must agree and a full death date match, or a
    full birth date where the survey has no death; a full birth on both must agree.
    Only one-to-one pairs count."""
    pairs: dict[str, list[str]] = {}
    lines: dict[str, list[str]] = {}
    for r in rows:
        if not r.get('url') or not r['given']:
            continue
        words = {fold(w).strip('.') for w in r['surnames'].split()}
        hits = []
        for line, _, _, first, last, birth, death in survey:
            if not (first and last) or fold(first.split()[0]) != fold(r['given']):
                continue
            if fold(last.split()[-1]) not in words:
                continue
            if len(r['birth']) == 10 and birth and len(birth) == 10 and birth != r['birth']:
                continue
            if (len(r['death']) == 10 and death == r['death']) or (
                    not death and len(r['birth']) == 10 and birth == r['birth']):
                hits.append(line)
        if len(hits) == 1:
            pairs.setdefault(r['url'], []).append(hits[0])
            lines.setdefault(hits[0], []).append(r['url'])
    return {line: urls[0] for line, urls in lines.items()
            if len(urls) == 1 and len(pairs[urls[0]]) == 1}


def links(rows: list[dict], survey: list, review: Path) -> list[dict]:
    """Find a Grave links keyed like world/holy-rosary-record-links.json: the survey
    wording and dates the directory shows. Wording shared by two entries is skipped."""
    from scripts.survey_cards import cards
    found = link_survey(rows, survey)
    shown = cards(review)
    with closing(sqlite3.connect(review / 'memorials.sqlite')) as db:
        order = db.execute('SELECT line_id, section, row_number, transcript_position FROM survey_order').fetchall()
    ident = lambda e: (' '.join(e['text'].split()), e.get('birth'), e.get('death'))
    seen: dict[tuple, int] = {}
    for e in shown.values():
        seen[ident(e)] = seen.get(ident(e), 0) + 1
    out = []
    for line, section, row, pos in order:
        e = shown.get(f'{section}-{int(row) if row else 0}-{pos}')
        if e and line in found and seen[ident(e)] == 1:
            text, birth, death = ident(e)
            out.append({'survey': text, 'birth': birth, 'death': death, 'sources': [found[line]]})
    return sorted(out, key=lambda r: (r['survey'], r['birth'] or '', r['death'] or ''))


def publish(folder: Path = FOLDER, review: Path = ROOT / 'review') -> dict:
    """Write world/holy-rosary-findagrave.json from the private table and the survey rows."""
    import json
    from scripts.reconstruct import reconstruct, read_rows
    from scripts.survey_cards import row_points
    with closing(sqlite3.connect(folder / 'findagrave.sqlite')) as db:
        db.row_factory = sqlite3.Row
        rows = [dict(r) for r in db.execute('SELECT * FROM memorials')]
    with closing(sqlite3.connect(review / 'memorials.sqlite')) as db:
        survey = db.execute("SELECT id, section, row_number, first_name, last_name, birth, death "
                            "FROM entries WHERE source='survey'").fetchall()
    with (review / 'survey_rows.csv').open(encoding='utf8') as fh:
        counts = read_rows(csv.DictReader(fh))
    grid = json.loads((WORLD / 'holy-rosary-survey-grid.json').read_text())
    stones = json.loads((WORLD / 'holy-rosary-scene.json').read_text())['stones']
    info, _, _ = reconstruct(grid, counts, stones)
    taken = set()
    for name in ('memorials', 'newspapers', 'inscriptions', 'headstones'):
        taken |= set(json.loads((WORLD / f'holy-rosary-{name}.json').read_text(encoding='utf8')))
    sections = json.loads((WORLD / 'holy-rosary-mausoleums.json').read_text(encoding='utf8'))['sections']
    lines = row_points(info, stones)
    where = {f'{px},{py}': (section, str(i + 1))
             for (section, i), points in lines.items() for py, px in points}
    named = name_stones(rows, survey, where)
    by_full = {r['key'] for group in named.values() for r in group}
    rest = [r for r in rows if r['key'] not in by_full]
    matched = surname_stones(rest, survey, lines, stones, exclude=set(named))
    placed = by_full | {r['key'] for group in matched.values() for r in group}
    people = [r for r in newcomers(rows, survey) if r['key'] not in placed]
    output, skipped = place(people, lines, taken, sections)
    for key, group in named.items():
        output.setdefault(key, []).extend(entry(r, 'name') for r in group)
    for key, group in matched.items():
        output.setdefault(key, []).extend(entry(r, 'surname') for r in group)
    linked = links(rows, survey, review)
    PUBLISHED.write_text(json.dumps({'stones': dict(sorted(output.items())), 'links': linked},
                                    indent=1, ensure_ascii=False) + '\n', encoding='utf8')
    return {'people': len(people) - len(skipped), 'stones': len(output), 'skipped': len(skipped),
            'links': len(linked), 'by_name': len(by_full), 'name_stones': len(named),
            'by_surname': len(placed - by_full), 'surname_stones': len(matched)}


def name_stones(rows: list[dict], survey: list, where: dict,
                review: Path = HEADSTONES) -> dict[str, list[dict]]:
    """Later burials whose full name and dates were read on a stone in the panoramas,
    from the private review/holy-rosary-headstones/names.jsonl. Without it, none."""
    import json
    path = review / 'names.jsonl'
    if not path.exists():
        return {}
    read = [json.loads(line) for line in path.read_text(encoding='utf8').splitlines() if line.strip()]
    return by_name(rows, survey, read, where)


def surname_stones(rows: list[dict], survey: list, lines: dict, stones: list,
                   review: Path = HEADSTONES, exclude: set = frozenset()) -> dict[str, list[dict]]:
    """Later burials matched by family name to stones read in the panorama review.
    Without the private review folder nothing is matched."""
    import json
    from scripts.headstone_recipes import read
    if not (review / 'catalog').is_dir():
        return {}
    checks_path, plan_path = review / 'pose-checks.json', review / 'plan.json'
    checks = json.loads(checks_path.read_text(encoding='utf8')) if checks_path.exists() else {}
    views = {}
    if plan_path.exists():
        for sheet in json.loads(plan_path.read_text(encoding='utf8'))['sheets']:
            for stone in sheet['stones']:
                for v in stone['views']:
                    views[(stone['key'], v['n'])] = v
    where = {f'{px},{py}': (section, str(i + 1))
             for (section, i), points in lines.items() for py, px in points}
    directory = json.loads((WORLD / 'holy-rosary-memorials.json').read_text(encoding='utf8'))
    here = {k: [e['text'] for e in v] for k, v in directory.items()}
    recipes = json.loads((WORLD / 'holy-rosary-headstones.json').read_text(encoding='utf8'))
    shared = {k: v['shared'] for k, v in recipes.items() if v.get('shared')}
    keys = {f'{s[0]},{s[1]}' for s in stones} - set(exclude)
    return by_surname(rows, survey, readings(read(review / 'catalog'), keys, checks, views),
                      where, here, shared)


def ranges(nums: list[int]) -> str:
    out, start = [], None
    for i, n in enumerate(nums):
        if start is None:
            start = n
        if i + 1 == len(nums) or nums[i + 1] != n + 1:
            out.append(str(start) if start == n else f'{start}-{n}')
            start = None
    return ', '.join(out) or 'none'


def report(s: dict) -> str:
    lines = [
        f"Files read: {s['files']}",
        *([f"Memorials: {s['memorials']} from {s['exports']} export(s); copied pages ignored"]
          if s.get('exports') else
          [f"Memorials: {s['memorials']} from {s['pages']} pages",
           f"Missing pages up to the last one read: {ranges(s['missing_pages'])}"]),
        f"With plot info: {s['with_plot']} ({s['with_section']} give a section)",
        f"Unique survey matches (death date, given name, surname): {s['survey_matches']}",
        f"Of those with a section, same section and row as the survey: "
        f"{s['plot_agrees']} of {s['plot_compared']}",
        f"Parsing problems: {len(s['problems'])}",
        *[f'  {p}' for p in s['problems']],
    ]
    return '\n'.join(lines) + '\n'


if __name__ == '__main__':
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else FOLDER
    stats = build(folder)
    # Counts only: no names reach the console or logs.
    sys.stdout.write(report({**stats, 'problems': [p.split(':')[0] for p in stats['problems']]}))
    if folder == FOLDER:
        placed = publish()
        print(f"Published {placed['people']} later burials on {placed['stones']} stones "
              f"to {PUBLISHED.relative_to(ROOT)}; {placed['skipped']} have no row in the walk; "
              f"{placed['links']} survey people linked to their memorial; "
              f"{placed['by_name']} matched by full name and dates to {placed['name_stones']} stones; "
              f"{placed['by_surname']} matched by family name to {placed['surname_stones']} reviewed stones")
