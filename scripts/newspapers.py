"""Private, resumable newspaper research store for Holy Rosary memorials.

The store lives in ignored research storage (review/holy-rosary-db/newspapers.sqlite)
and survives `scripts.memorials` rebuilds. The browser harvester
(scripts/newspaper-harvest.js) collects archive search results and page OCR in batches.
Every table is keyed by archive identifiers, so re-ingesting a batch updates rows in place.

    python -m scripts.newspapers init                # create tables, queue searches
    python -m scripts.newspapers legacy PAGES_CSV    # register previously found pages
    python -m scripts.newspapers ingest FILE...      # import drained harvester batches
    python -m scripts.newspapers status              # progress and failures
"""
import argparse
import base64
import csv
import gzip
import hashlib
import json
import os
import re
import sqlite3
import sys
from contextlib import closing
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
REVIEW = Path(os.environ.get('POODOO_REVIEW') or ROOT / 'review')
STORE = REVIEW / 'holy-rosary-db' / 'newspapers.sqlite'
ARCHIVE = 'https://vermilion.advantage-preservation.com'
PROVIDER = 'Vermilion Parish Library digital archive (Advantage Archives)'
PAGE_ID = re.compile(r'^([a-z_]+?)_usa_louisiana_([a-z_]+)_(\d{8})_english_([0-9a-z]+)$')
FULL_RANGE = ('01/01/1800', '12/31/2026')

# Exact phrases sent to the public archive search. Only place and cemetery terms
# are searched remotely. Personal names are matched locally against cached OCR.
PHRASES = [
    'kaplan cemetery', 'kaplan catholic cemetery', 'holy rosary cemetery',
    'holy rosary catholic cemetery', 'holy rosary roman catholic cemetery',
    'most holy rosary cemetery', 'holy rosary church cemetery', 'holy rosary mausoleum',
    'rosary mausoleum', 'kaplan mausoleum', 'mausoleum in kaplan', 'catholic cemetery in kaplan',
    'catholic cemetery of kaplan', 'cemetery in kaplan', 'cemetery of kaplan', 'buried in kaplan',
    'burial in kaplan', 'interment in kaplan', 'entombment in kaplan', 'entombed in kaplan',
    'laid to rest in kaplan', 'holy rosary cemetary', 'kaplan cemetary', 'holy rosay',
    'holy rosery cemetery', 'cimetiere de kaplan', 'kaplan catholic cemetary',
    'our lady of the most holy rosary', 'interment will be in kaplan', 'burial will be in kaplan',
    # Second pass: OCR variants that drop 'holy', misspell 'cemetery', or use 'at Kaplan'.
    'rosary cemetery', 'rosary cemetary', 'rosary cemetry', 'kaplan cemetry', 'cemetery at kaplan',
    'catholic cemetery kaplan', 'kaplan catholic mausoleum', 'burial at kaplan', 'interred in kaplan',
]

SLUGS = {
    'abbeville_meridional': 'Abbeville Meridional', 'kaplan_herald': 'Kaplan Herald',
    'the_kaplan_herald': 'The Kaplan Herald', 'gueydan_journal': 'Gueydan Journal',
    'the_gueydan_journal': 'The Gueydan Journal', 'abbeville_progress': 'Abbeville Progress',
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS publications(name TEXT PRIMARY KEY, first_year INT, last_year INT,
    pages_reported INT, observed_at TEXT);
CREATE TABLE IF NOT EXISTS searches(id INTEGER PRIMARY KEY, phrase TEXT NOT NULL,
    date_from TEXT NOT NULL, date_to TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    result_count INT, result_pages INT, pages_done INT NOT NULL DEFAULT 0, year_counts TEXT,
    attempts INT NOT NULL DEFAULT 0, last_error TEXT, updated_at TEXT,
    UNIQUE(phrase, date_from, date_to));
CREATE TABLE IF NOT EXISTS search_results(search_id INT NOT NULL, result_page INT NOT NULL,
    received_at TEXT, PRIMARY KEY(search_id, result_page));
CREATE TABLE IF NOT EXISTS search_hits(search_id INT NOT NULL, page_id TEXT NOT NULL,
    rank INT, snippet TEXT, PRIMARY KEY(search_id, page_id));
CREATE TABLE IF NOT EXISTS pages(page_id TEXT PRIMARY KEY, publication TEXT, issue_date TEXT,
    page_label TEXT, viewer_url TEXT NOT NULL, highlight TEXT, pubdate_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending', attempts INT NOT NULL DEFAULT 0, last_error TEXT,
    discovered_by TEXT, discovered_at TEXT, fetched_at TEXT, ocr_chars INT, text_sha256 TEXT,
    legacy INT NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS pages_by_status ON pages(status, attempts);
CREATE INDEX IF NOT EXISTS pages_by_issue ON pages(publication, issue_date);
CREATE TABLE IF NOT EXISTS page_text(page_id TEXT PRIMARY KEY, width REAL, height REAL,
    items TEXT, text TEXT);
CREATE VIRTUAL TABLE IF NOT EXISTS page_fts USING fts5(page_id UNINDEXED, text);
CREATE TABLE IF NOT EXISTS events(at TEXT, kind TEXT, ref TEXT, detail TEXT);
"""


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def connect(path=None):
    path = Path(path or STORE)
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=30, check_same_thread=False)
    db.execute('PRAGMA journal_mode=WAL')
    db.executescript(SCHEMA)
    return db


def parse_page_id(page_id):
    """Split an archive filename into publication slug, ISO issue date and page label."""
    match = PAGE_ID.match(page_id or '')
    if not match:
        return None
    slug, _, ymd, page = match.groups()
    try:
        issue = date(int(ymd[:4]), int(ymd[4:6]), int(ymd[6:])).isoformat()
    except ValueError:
        return None
    return slug, issue, page


def viewer_url(page_id, highlight=None):
    """Direct link to the scanned page. The optional quoted phrase only highlights a place term."""
    if not parse_page_id(page_id):
        raise ValueError('Unexpected page identifier')
    query = f'fn={page_id}&df=1&dt=1'
    if highlight:
        query = 'k=' + quote(f'"{highlight}"') + '&i=f&' + query
    return f'{ARCHIVE}/viewer/?{query}'


def search_url(phrase, start=FULL_RANGE[0], end=FULL_RANGE[1]):
    return (f'{ARCHIVE}/search?k=' + quote(f'"{phrase}"') + '&d=' + quote(f'{start}-{end}', safe='')
            + '&i=f&m=between')


def queue_searches(db, phrases=PHRASES, span=FULL_RANGE):
    with db:
        for phrase in phrases:
            db.execute('INSERT OR IGNORE INTO searches(phrase,date_from,date_to,updated_at) VALUES (?,?,?,?)',
                       (phrase, *span, now()))


def add_page(db, page_id, publication=None, page_label=None, highlight=None, discovered_by=None, legacy=False):
    parsed = parse_page_id(page_id)
    if not parsed:
        db.execute('INSERT INTO events VALUES (?,?,?,?)', (now(), 'bad-page-id', page_id[:200], discovered_by))
        return False
    slug, issue, label = parsed
    db.execute("""INSERT INTO pages(page_id,publication,issue_date,page_label,viewer_url,highlight,
                    discovered_by,discovered_at,legacy) VALUES (?,?,?,?,?,?,?,?,?)
                  ON CONFLICT(page_id) DO UPDATE SET
                    publication=coalesce(pages.publication, excluded.publication),
                    highlight=coalesce(pages.highlight, excluded.highlight),
                    viewer_url=CASE WHEN pages.highlight IS NULL THEN excluded.viewer_url ELSE pages.viewer_url END,
                    legacy=max(pages.legacy, excluded.legacy)""",
               (page_id, publication or SLUGS.get(slug, slug.replace('_', ' ').title()), issue,
                page_label or label, viewer_url(page_id, highlight), highlight, discovered_by, now(), int(legacy)))
    return True


def import_legacy(db, path):
    """Queue the earlier February 1997-June 2007 page list with its original search phrase."""
    count = 0
    with open(path, encoding='utf-8-sig', newline='') as handle, db:
        for row in csv.DictReader(handle):
            fn = parse_qs(urlsplit(row['source_url']).query).get('fn', [''])[0]
            phrase = (row.get('search_phrases') or '').split(';')[0].strip() or None
            count += add_page(db, fn, row.get('publication'), row.get('page_as_indexed'), phrase,
                              'legacy pages.csv', legacy=True)
    return count


def lines_text(lines):
    """OCR lines arrive in the PDF content-stream order, which follows the scanned columns."""
    return '\n'.join(line[4] for line in lines if line[4].strip())


def receive(db, body):
    kind = body.get('kind')
    if kind == 'search':
        page, total = int(body['page']), int(body['total'])
        with db:
            row = db.execute('SELECT id FROM searches WHERE phrase=? ORDER BY id LIMIT 1', (body['phrase'],)).fetchone()
            if not row:
                raise ValueError('Unknown search')
            sid = row[0]
            pages = -(-total // 10)
            years = body.get('years')
            db.execute("""UPDATE searches SET result_count=?, result_pages=?,
                          year_counts=coalesce(?, year_counts), updated_at=? WHERE id=?""",
                       (total, pages, json.dumps(years) if years else None, now(), sid))
            for rank, hit in enumerate(body.get('hits', []), (page - 1) * 10 + 1):
                if add_page(db, hit['fn'], hit.get('publication'), hit.get('page'), body['phrase'], 'search:' + body['phrase']):
                    db.execute('INSERT OR REPLACE INTO search_hits VALUES (?,?,?,?)',
                               (sid, hit['fn'], rank, (hit.get('snippet') or '')[:4000]))
            db.execute('INSERT OR REPLACE INTO search_results VALUES (?,?,?)', (sid, page, now()))
            done = db.execute('SELECT count(*) FROM search_results WHERE search_id=? AND result_page<=?',
                              (sid, pages)).fetchone()[0]
            status = 'complete' if done >= pages else 'partial'
            db.execute('UPDATE searches SET pages_done=?, status=? WHERE id=?', (done, status, sid))
        return 'search'
    if kind == 'page':
        page_id = body['id']
        lines = [[int(x), int(y), int(w), int(h), str(t)[:2000]] for x, y, w, h, t in body['lines']]
        text = lines_text(lines)
        with db:
            if not add_page(db, page_id, discovered_by='harvest'):
                raise ValueError('Unexpected page identifier')
            db.execute('INSERT OR REPLACE INTO page_text VALUES (?,?,?,?,?)',
                       (page_id, body.get('width'), body.get('height'), json.dumps(lines, separators=(',', ':')), text))
            db.execute('DELETE FROM page_fts WHERE page_id=?', (page_id,))
            db.execute('INSERT INTO page_fts VALUES (?,?)', (page_id, text))
            db.execute("""UPDATE pages SET status=?, pubdate_id=?, fetched_at=?, ocr_chars=?, text_sha256=?,
                          last_error=NULL, attempts=attempts+1 WHERE page_id=?""",
                       ('fetched' if text.strip() else 'empty', str(body.get('pubdate') or ''), now(), len(text),
                        hashlib.sha256(text.encode()).hexdigest(), page_id))
        return 'page'
    if kind == 'fail':
        with db:
            if body['target'] == 'page':
                db.execute("""UPDATE pages SET attempts=attempts+1, last_error=?,
                              status=CASE WHEN status='fetched' THEN status ELSE 'failed' END WHERE page_id=?""",
                           (str(body.get('error'))[:500], body['id']))
            else:
                db.execute('UPDATE searches SET attempts=attempts+1, last_error=? WHERE phrase=?',
                           (str(body.get('error'))[:500], body['id']))
            db.execute('INSERT INTO events VALUES (?,?,?,?)',
                       (now(), 'fail-' + body['target'], str(body['id'])[:200], str(body.get('error'))[:500]))
        return 'fail'
    raise ValueError('Unknown kind')


def decode_batch(raw):
    """Accept a saved tool result ([{type,text}]), a JSON string or the bare H1 payload."""
    raw = raw.strip()
    if raw.startswith('['):
        raw = ''.join(part.get('text', '') for part in json.loads(raw))
    marker = raw.find('H1:')
    if marker < 0:
        raise ValueError('No harvest batch found')
    _, number, payload = raw[marker:].split(':', 2)
    payload = re.match(r'[A-Za-z0-9+/=]+', payload).group(0)
    return int(number), json.loads(gzip.decompress(base64.b64decode(payload)))


def ingested(db):
    return {int(r[0]) for r in db.execute("SELECT ref FROM events WHERE kind='batch'")}


def scan(db, folder):
    """Ingest saved harvester batches in a folder that have not been imported yet."""
    seen, results = ingested(db), []
    for path in sorted(Path(folder).glob('*'), key=lambda p: p.stat().st_mtime):
        if path.suffix not in ('.txt', '.json') or path.stat().st_size < 20:
            continue
        head = path.read_text(encoding='utf-8', errors='ignore')
        match = re.search(r'H1:(\d+):', head)
        if match and int(match.group(1)) not in seen:
            results.append(ingest(db, path))
            seen.add(results[-1][0])
    return results


def ingest(db, path):
    number, entries = decode_batch(Path(path).read_text(encoding='utf-8'))
    counts = {}
    for entry in entries:
        try:
            kind = receive(db, entry)
        except (KeyError, ValueError, TypeError) as error:
            kind = 'rejected'
            with db:
                db.execute('INSERT INTO events VALUES (?,?,?,?)', (now(), 'rejected', str(entry.get('id') or entry.get('phrase'))[:200], repr(error)[:300]))
        counts[kind] = counts.get(kind, 0) + 1
    with db:
        db.execute('INSERT INTO events VALUES (?,?,?,?)', (now(), 'batch', str(number), json.dumps(counts)))
    return number, counts


def status(db):
    out = {}
    out['searches'] = db.execute('SELECT status,count(*),sum(result_count) FROM searches GROUP BY status').fetchall()
    out['pages'] = db.execute('SELECT status,count(*) FROM pages GROUP BY status').fetchall()
    out['legacy'] = db.execute('SELECT status,count(*) FROM pages WHERE legacy=1 GROUP BY status').fetchall()
    out['recent_failures'] = db.execute("SELECT * FROM events WHERE kind LIKE 'fail%' ORDER BY at DESC LIMIT 5").fetchall()
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--store', type=Path, default=STORE)
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('init')
    legacy = sub.add_parser('legacy')
    legacy.add_argument('csv', type=Path)
    take = sub.add_parser('ingest')
    take.add_argument('files', type=Path, nargs='*')
    take.add_argument('--scan', type=Path, help='folder of saved batches; imports new ones')
    sub.add_parser('status')
    args = parser.parse_args(argv)
    with closing(connect(args.store)) as db:
        if args.command == 'init':
            queue_searches(db)
            print(status(db))
        elif args.command == 'legacy':
            print(import_legacy(db, args.csv), 'legacy pages queued')
        elif args.command == 'status':
            print(json.dumps(status(db), indent=1))
        elif args.command == 'ingest':
            for file in args.files:
                print(*ingest(db, file))
            if args.scan:
                for result in scan(db, args.scan):
                    print(*result)


if __name__ == '__main__':
    sys.exit(main())
