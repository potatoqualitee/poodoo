"""Run the Vincent refresh in a disposable, main-only Actions job."""
import base64
import hashlib
import json
import lzma
import os
from pathlib import Path
import tempfile
import time
from urllib.error import URLError
from urllib.request import build_opener, Request

from scripts.cache_portraits import Direct
from scripts.refresh_vincent import PUBLIC, ROOT, collect, generate, save

FEED = 'https://websites.tukios.com/api/v1/obituaries?siteAlias=650cfa8d&per_page=1000&include_services=true'


def fetch_page(page, token):
    request = Request(f'{FEED}&page={page}', headers={
        'Authorization': 'Bearer ' + token, 'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; Memorial directory refresh)'})
    for attempt in range(3):
        try:
            with build_opener(Direct).open(request, timeout=60) as response:
                return json.load(response)
        except (URLError, TimeoutError, json.JSONDecodeError):
            if attempt == 2:
                raise
            time.sleep(3 * (attempt + 1))


def unpack(first, second, digest):
    survey = lzma.decompress(base64.b64decode(first + second, validate=True))
    if hashlib.sha256(survey).hexdigest() != digest:
        raise ValueError('Survey checksum mismatch')
    return survey


def restore_portraits(folder, directory):
    folder.mkdir(exist_ok=True)
    for entries in directory.values():
        for entry in entries:
            for match in entry['matches']:
                key = match.get('photoKey')
                if key and match.get('photo'):
                    if len(key) != 64 or any(c not in '0123456789abcdef' for c in key):
                        raise ValueError('Invalid portrait key')
                    (folder / (key + '.jpg')).write_bytes(base64.b64decode(match['photo'], validate=True))


def refresh():
    # Keep secrets out of child processes, including image conversion.
    token = os.environ.pop('VINCENT_TOKEN')
    survey = unpack(os.environ.pop('SURVEY_A'), os.environ.pop('SURVEY_B'), os.environ.pop('SURVEY_SHA'))
    if not token or not survey:
        raise ValueError('Missing inputs')
    records = collect(lambda page: fetch_page(page, token))
    path = ROOT / PUBLIC
    previous = json.loads(path.read_bytes())
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        (folder/'holros.txt').write_bytes(survey)
        restore_portraits(folder/'portraits', previous)
        candidate = generate(folder, records, previous)
    matches = [m for entries in candidate.values() for entry in entries for m in entry['matches']]
    if candidate != previous:
        save(path, candidate)
    print(f'{len(records)} records, {len(matches)} matches, '
          f'{sum(bool(m.get("photo")) for m in matches)} portraits. Changed: {candidate != previous}')


if __name__ == '__main__':
    try:
        refresh()
    except Exception as error:
        # Never put response bodies, survey data, or request details in public logs.
        raise SystemExit(f'Vincent refresh stopped ({type(error).__name__}).') from None
