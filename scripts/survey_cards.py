"""Build the offline survey cards from a local research database."""
import base64
from html import unescape
import json
import re
import hashlib
from pathlib import Path
import sqlite3
from contextlib import closing
from urllib.parse import urlsplit

from scripts.memorials import DATE


def trusted(url, host):
    try:
        parts = urlsplit(url or '')
        return parts.scheme == 'https' and parts.netloc == host and '\\' not in url
    except ValueError:
        return False


ARCHIVE_HOST = 'vermilion.advantage-preservation.com'
CATEGORIES = {'obituary', 'death_notice', 'funeral', 'memorial', 'reference'}


def newspaper_sources(database):
    """Verified newspaper citations per survey line. Only citation metadata leaves the research database."""
    found, placed = {}, {}
    if not Path(database).exists():
        return found
    with closing(sqlite3.connect(Path(database).as_uri() + '?mode=ro', uri=True)) as db:
        rows = db.execute("""
            SELECT p.survey_line, s.source_id, a.article_id, a.kind, s.publisher, s.published, s.page, s.url
            FROM person_sources ps JOIN people p USING(person_id) JOIN sources s USING(source_id)
            JOIN articles a ON a.source_id=s.source_id
            WHERE ps.status='verified' AND s.source_type='newspaper' AND p.survey_line IS NOT NULL
              -- A notice that places the burial in another cemetery waits for review (burial-place-conflicts.csv).
              -- A reviewer's verified decision for this person settles it, for instance when OCR
              -- ran two notices together and the burial was read from the other one.
              AND (a.burial_class NOT IN ('other_cemetery', 'holy_rosary_church_burial_elsewhere')
                   OR EXISTS (SELECT 1 FROM matches m WHERE m.article_id=a.article_id AND m.target=ps.person_id
                              AND m.status='verified' AND m.decided_by='manual'))
            ORDER BY p.survey_line, s.published, s.publisher, CAST(s.page AS INTEGER), s.page, s.source_id""").fetchall()
        for line, sid, article, kind, publisher, published, page, url in rows:
            if not trusted(url, ARCHIVE_HOST):
                continue
            source = dict(id=sid, type='newspaper', category=kind if kind in CATEGORIES else 'reference',
                          publisher=publisher, published=published, page=page, url=url)
            more = [dict(page=label, url=link) for label, link in db.execute(
                "SELECT page_label, viewer_url FROM continuations WHERE article_id=? AND status='fetched' ORDER BY page_label",
                (article,)) if trusted(link, ARCHIVE_HOST)]
            # The same notice printed again in the same issue stays linked, under the first printing.
            twins = db.execute("""SELECT CASE WHEN article_id=?1 THEN copy_of ELSE article_id END FROM copies
                WHERE ?1 IN (article_id, copy_of) AND relation IN ('same page', 'same issue, another page')""", (article,))
            first = next((placed[line, twin] for twin, in twins if (line, twin) in placed), None)
            if first:
                if all(part['url'] != url for part in first.setdefault('continued', [])):
                    first['continued'].append(dict(page=page, url=url, repeat=True))
                continue
            if more:
                source['continued'] = more
            if not any(s['url'] == url for s in found.get(line, [])):
                found.setdefault(line, []).append(source)
                placed[line, article] = source
    return found


def cards(folder, portraits=None, research=None):
    portraits = portraits or folder / "portraits"
    result = {}
    # Newspaper citations join only when asked for: the published directory never carries them.
    sources = newspaper_sources(research) if research else {}
    with closing(sqlite3.connect((folder / 'memorials.sqlite').as_uri() + '?mode=ro', uri=True)) as db:
        for line, section, row, pos, reported, raw, birth, death, name, url, image, born, died, obituary in db.execute("""
            SELECT s.line_id, s.section, s.row_number, s.transcript_position, s.reported, e.raw, e.birth, e.death,
                   o.display_name, o.url, o.image_ref, o.birth, o.death, json_extract(o.raw, '$.obituary_text')
            FROM survey_order s JOIN entries e ON e.source='survey' AND e.id=s.line_id
            LEFT JOIN candidates c ON c.source=e.source AND c.entry_id=e.id
            LEFT JOIN obits o ON o.id=c.obit_id AND o.published=1
              AND (e.birth IS NULL OR o.birth IS NULL OR e.birth=o.birth)
              AND (e.death IS NULL OR o.death IS NULL OR e.death=o.death)
            WHERE s.row_number IS NOT NULL OR s.section IN ('E', 'F', 'G', 'H')
        """):
            if not (reported or death or name or line in sources):
                continue
            # Preserve the survey's given names but omit notes and unparsed fields.
            # The mausoleum sections E to H have no row number after the letter.
            line_body = body = re.sub(r'^\S+\s+\d*\s*\+?\s*', '', raw)
            date = DATE.search(body)
            if date:
                body = body[:date.start()]
            fields = re.split(r'\s{2,}|\b\d', body, maxsplit=2)
            label = ' '.join(field.strip() for field in reversed(fields[:2]) if field.strip())
            # "Infant Girl of" keeps the parent's name from the last column, after any dates.
            if re.search(r'(?i)\bof$', fields[0].strip()):
                parent = re.search(r"([A-Za-z][A-Za-z.' ]*[A-Za-z.])\s*$", line_body[len(fields[0]):])
                label = ' '.join([fields[0].strip()] + ([parent[1]] if parent else []))
            key = f'{section}-{int(row) if row else 0}-{pos}'
            entry = result.setdefault(key, dict(text=label,
                                               reported=bool(reported), matches=[]))
            # A single date in the survey may fall in the wrong column.
            if birth and death:
                entry.update(birth=birth, death=death)
            # Otherwise keep the years the survey gives, such as "1920    1988".
            elif years := re.findall(r'\b(1[89]\d\d|20\d\d)\b', line_body):
                entry['years'] = years[:2]
            if line in sources:
                entry['newspapers'] = sources[line]
            if not name or not trusted(url, 'www.vincentfuneralhome.net'):
                continue
            match = dict(name=name, url=url, birth=born, death=died)
            if obituary:
                body = re.sub(r'(?i)<(?:br\b[^>]*|/p|/div)>', '\n', obituary)
                text = unescape(re.sub(r'<[^>]+>', ' ', body))
                match['obituary'] = '\n\n'.join(' '.join(line.split()) for line in text.splitlines() if line.strip())
            if trusted(image, 'cdn.tukioswebsites.com'):
                local = portraits / (hashlib.sha256(image.encode()).hexdigest() + '.jpg')
                if local.is_file():
                    match['photoKey'] = local.stem
                    match['photo'] = base64.b64encode(local.read_bytes()).decode()
            entry['matches'].append(match)
    return result


def row_points(info, stones):
    """Stone centres on each reconstructed row line, in survey reading order.
    Keys are (section letter, zero-based row) and include lines the survey never numbered."""
    groups = {}
    axes = [(x, region['s'], region['n'], name, i)
            for name, region in info['regions'].items()
            for i, x in enumerate(region['axes'])]
    for px, py, *_ in stones:
        x, y = 18 + px/8, 972 - py/8
        nearest = min(((abs(x-ax), name, i) for ax, s, n, name, i in axes
                       if s <= y <= n and abs(x-ax) <= 1.5), default=None)
        if nearest:
            groups.setdefault(nearest[1:], []).append((py, px))
    return {(letter, i): sorted(groups.get((name, i), []), reverse=letter < 'I')
            for letter, name in info['layouts']['paired'].items()
            for i in range(len(info['regions'][name]['axes']))}


def associate(info, stones, entries):
    """Group survey entries by relative rank within a proposed row."""
    lines = row_points(info, stones)
    output = {}
    for letter in info['layouts']['paired']:
        for i, count in enumerate(info['rows'][letter]):
            points = lines[letter, i]
            if not points:
                continue
            for j in range(count):
                key = f'{letter}-{i+1}-{j+1}'
                if key in entries:
                    py, px = points[int((j+.5)*len(points)/count)]
                    output.setdefault(f'{px},{py}', []).append(entries[key])
    return output


MAUSOLEUMS = ('E', 'F', 'G', 'H')


def mausoleums(sections, entries):
    """Each mausoleum section's people, in survey order, at its building's key."""
    output = {}
    for key in sorted(entries, key=lambda k: int(k.rsplit('-', 1)[1])):
        letter, row, _ = key.split('-')
        if letter in sections and row == '0':
            output.setdefault(sections[letter]['key'], []).append(entries[key])
    return output


def directory(folder, portraits=None, research=None):
    from scripts.reconstruct import ROOT, reconstruct, read_rows
    import csv
    with (folder/'survey_rows.csv').open(encoding='utf8') as f:
        rows = read_rows(csv.DictReader(f))
    grid = json.loads((ROOT/'world/holy-rosary-survey-grid.json').read_text())
    stones = json.loads((ROOT/'world/holy-rosary-scene.json').read_text())['stones']
    info, _, _ = reconstruct(grid, rows, stones)
    entries = cards(folder, portraits, research)
    placed = associate(info, stones, entries)
    # The building for each section is an estimate: see world/holy-rosary-mausoleums.json.
    sections = json.loads((ROOT/'world/holy-rosary-mausoleums.json').read_text(encoding='utf8'))['sections']
    for key, people in mausoleums(sections, entries).items():
        placed.setdefault(key, []).extend(people)
    return placed


def newspaper_directory(folder):
    """Each stone's people with verified newspaper citations."""
    research = folder / 'holy-rosary-db' / 'memorial-research.sqlite'
    if not research.exists():
        return {}
    fields = ('text', 'reported', 'birth', 'death', 'years', 'newspapers')
    return {key: people for key, group in directory(folder, research=research).items()
            if (people := [{k: e[k] for k in fields if k in e} for e in group if e.get('newspapers')])}


def published_newspapers(papers, published):
    """Citations joined by stone and name. People the directory lacks keep their survey fields."""
    return {key: [dict(text=e['text'], newspapers=e['newspapers'])
                  if e['text'] in {p['text'] for p in published.get(key, [])} else e for e in group]
            for key, group in papers.items()}


if __name__ == '__main__':
    import os
    ROOT = Path(__file__).resolve().parents[1]
    folder = Path(os.environ.get('POODOO_REVIEW') or ROOT / 'review')
    output = directory(folder)
    path = ROOT/'world/generated/memorial-cards.json'
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(output, separators=(',', ':')), encoding='utf8')
    matches = [m for group in output.values() for entry in group for m in entry['matches']]
    print(len(output), 'with estimates,', len(matches), 'links,',
          sum('photo' in m for m in matches), 'portraits')
    papers = newspaper_directory(folder)
    if papers:
        public = published_newspapers(papers, json.loads((ROOT/'world/holy-rosary-memorials.json').read_text(encoding='utf8')))
        (ROOT/'world/holy-rosary-newspapers.json').write_text(json.dumps(public, indent=1) + '\n', encoding='utf8')
        people = [entry for group in public.values() for entry in group]
        print(sum(len(e['newspapers']) for e in people), 'newspaper sources for', len(people), 'people,',
              sum('reported' in e for e in people), 'not yet in the directory')
