"""Refresh the mapped directory from Vincent's published records on the local PC."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile
import time

from scripts import cache_portraits, memorials, survey_cards

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / 'review'
PUBLIC = Path('world/holy-rosary-memorials.json')
REMOTE = 'https://github.com/potatoqualitee/poodoo.git'


def save(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(json.dumps(data, separators=(',', ':')).encode())
    Path(temp.name).replace(path)


def validate(records, total):
    if not records or len(records) != total or len({str(r['id']) for r in records}) != total:
        raise ValueError('Incomplete or duplicate records')
    if any(not r['id'] or not r.get('display_name') for r in records):
        raise ValueError('Missing record fields')
    return records


def collect(fetch, delay=1):
    records = []
    page = 1
    while True:
        response = fetch(page)
        pages = int(response.get('last_page') or response['lastPage'])
        count = int(response['total'])
        if page == 1:
            last, total = pages, count
        if not 1 <= page <= last <= 100 or (last, total) != (pages, count) or not response['data']:
            raise ValueError('Feed changed during refresh')
        records.extend(response['data'])
        if page == last:
            return validate(records, total)
        page += 1
        time.sleep(delay)


def download(config):
    # The existing local extractor handles authentication. Never copy it into Git.
    source = Path(config['extractor'])
    if sha256(source.read_bytes()).hexdigest() != config['extractor_sha256']:
        raise ValueError('Extractor changed')
    client = runpy.run_path(str(source))
    if (client['API_URL'] != 'https://websites.tukios.com/api/v1/obituaries'
            or client['SITE_ALIAS'] != '650cfa8d'):
        raise ValueError('Unexpected feed')
    return collect(client['fetch_json'])


def local_records(path):
    data = json.loads(path.read_text(encoding='utf-8-sig'))
    meta = data.get('metadata', {})
    if meta.get('site_alias', '650cfa8d') != '650cfa8d':
        raise ValueError('Wrong export')
    return validate(data['records'], meta.get('record_count', len(data['records'])))


def combine(local, feed, local_newer=False):
    # Keep one complete record per id. The latest export wins overlapping IDs.
    sources = (feed, local) if local_newer else (local, feed)
    return list({str(r['id']): r for source in sources for r in source}.values())


def identity(item):
    return {k: v for k, v in item.items() if k != 'matches'}


def checked_update(previous, candidate):
    """Allow new matches, never drop an existing person, move them or lose a portrait."""
    if not previous or not candidate:
        raise ValueError('Empty directory')
    for key in previous.keys() | candidate.keys():
        group = previous.get(key, [])
        remaining = list(candidate.get(key, []))
        for person in group:
            urls = {m['url'] for m in person['matches']}
            current = next((e for e in remaining if identity(e) == identity(person)
                            and urls <= {m['url'] for m in e['matches']}), None)
            if current is None:
                raise ValueError('Existing entry missing')
            remaining.remove(current)
            for match in person['matches']:
                replacement = next(m for m in current['matches'] if m['url'] == match['url'])
                if match.get('photo') and not replacement.get('photo'):
                    replacement['photo'] = match['photo']
                    if 'photoKey' in match:
                        replacement['photoKey'] = match['photoKey']
                if any(match.get(k) and not replacement.get(k) for k in ('birth', 'death', 'obituary')):
                    raise ValueError('Existing content missing')
        if any(not entry['matches'] for entry in remaining):
            raise ValueError('Unrelated survey changes')
    return candidate


def generate(folder, records, previous, pictures=True):
    # Rebuild in isolation, leaving the research database and manual work alone.
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        stage = Path(temp)
        shutil.copyfile(folder/'holros.txt', stage/'holros.txt')
        export = stage/'records.json'
        save(export, {'records': records})
        memorials.build(stage, export)
        portraits = folder/'portraits'
        if pictures:
            # A missing portrait is retried on the next day's refresh.
            cache_portraits.cache(stage, portraits)
        return checked_update(previous, survey_cards.directory(stage, portraits))


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, check=True,
                          env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'}, timeout=120).stdout.strip()


def checkout():
    if git('branch', '--show-current') != b'main' or git('remote', 'get-url', '--push', '--all', 'origin').decode() != REMOTE:
        raise RuntimeError('Unexpected checkout')
    return git('rev-parse', 'HEAD'), git('ls-remote', 'origin', 'refs/heads/main').split()[0]


def send_pending(folder):
    pending = folder/'vincent-pending.json'
    if not pending.exists():
        return
    commit = json.loads(pending.read_bytes())['commit'].encode()
    head, upstream = checkout()
    if upstream != commit:
        if (head != commit or git('rev-parse', 'HEAD^') != upstream or
                git('diff', '--name-only', upstream, commit) != PUBLIC.as_posix().encode()):
            raise RuntimeError('Pending update diverged')
        git('push', 'origin', commit.decode() + ':refs/heads/main')
    pending.unlink()


def publish(folder, candidate, original):
    # Never include the user's staged changes or push unrelated local commits.
    head, upstream = checkout()
    target = ROOT / PUBLIC
    if head != upstream or git('status', '--porcelain', '--', PUBLIC.as_posix()) or target.read_bytes() != original:
        raise RuntimeError('Local or remote changes')
    save(target, candidate)
    try:
        git('commit', '--only', '-m', 'Refresh matched Holy Rosary obituaries and portraits', '--', PUBLIC.as_posix())
    except subprocess.SubprocessError:
        if git('rev-parse', 'HEAD') == head and json.loads(target.read_bytes()) == candidate:
            target.write_bytes(original)
        raise
    save(folder/'vincent-pending.json', {'commit': git('rev-parse', 'HEAD').decode()})
    send_pending(folder)


def run(folder, config, *, online=False, push=False, force=False):
    if push:
        send_pending(folder)
    state = folder/'vincent-state.json'
    cached = folder/'vincent-feed.json'
    today = datetime.now().astimezone().date().isoformat()
    local = Path(config['export'])
    fingerprints = [sha256((folder/'holros.txt').read_bytes()).hexdigest(),
                    sha256(local.read_bytes()).hexdigest() if local.exists() else None]
    original = (ROOT / PUBLIC).read_bytes()
    fingerprints.append(sha256(original).hexdigest())
    last = json.loads(state.read_bytes()) if state.exists() else {}
    fresh = cached.exists() and datetime.fromtimestamp(cached.stat().st_mtime).date().isoformat() == today
    if not force and fresh and last.get('day') == today and last.get('inputs') == fingerprints:
        return {**last, 'result': 'unchanged'}
    local_data = local_records(local) if local.exists() else []
    failed = False
    if online and (force or not fresh):
        try:
            records = download(config)
            save(cached, {'records': records})
        except Exception:
            failed = True
    feed = local_records(cached) if cached.exists() else []
    previous = json.loads(original)
    local_newer = local.exists() and cached.exists() and local.stat().st_mtime_ns > cached.stat().st_mtime_ns
    candidate = generate(folder, combine(local_data, feed, local_newer), previous, online)
    matches = [m for entries in candidate.values() for entry in entries for m in entry['matches']]
    result = dict(result='unchanged', local=len(local_data), feed=len(feed), matches=len(matches),
                  photos=sum(bool(m.get('photo')) for m in matches), feed_failed=failed)
    if candidate != previous:
        save(folder/'vincent-candidate.json', candidate)
        result['result'] = 'candidate'
        if push:
            publish(folder, candidate, original)
            result['result'] = 'published'
            fingerprints[2] = sha256((ROOT / PUBLIC).read_bytes()).hexdigest()
    if online and push and not failed:
        save(state, dict(day=today, inputs=fingerprints, **result))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--online', action='store_true')
    parser.add_argument('--publish', action='store_true')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    try:
        config = json.loads((FOLDER/'vincent-config.json').read_text(encoding='utf-8-sig'))
        result = run(FOLDER, config, online=args.online, push=args.publish, force=args.force)
    except Exception as exc:
        result = {'result': 'failed', 'error': type(exc).__name__}
    result['checked'] = datetime.now(timezone.utc).isoformat()
    save(FOLDER/'vincent-status.json', result)
    print(json.dumps(result))
    raise SystemExit(int(result['result'] == 'failed' or result.get('feed_failed', False)))
