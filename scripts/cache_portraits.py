import hashlib
import sqlite3
import subprocess
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from urllib.request import build_opener, HTTPRedirectHandler, Request

from scripts.survey_cards import trusted


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def thumbnail(data):
    if not data.startswith((b'\xff\xd8', b'\x89PNG', b'RIFF', b'GIF8')):
        return None
    return subprocess.run(['magick', '-limit', 'memory', '64MiB', '-[0]', '-auto-orient',
                           '-thumbnail', '144x180>', '-strip', '-quality', '82', 'jpg:-'],
                          input=data, capture_output=True, timeout=15, check=True).stdout


def fetch(url):
    if not trusted(url, 'cdn.tukioswebsites.com'):
        return False
    path = Path('review/portraits') / (hashlib.sha256(url.encode()).hexdigest()+'.jpg')
    if path.exists():
        return True
    try:
        with build_opener(Direct).open(Request(url, headers={'User-Agent':'Mozilla/5.0'}), timeout=12) as res:
            data = res.read(10000000)
        photo = thumbnail(data)
        if photo:
            path.write_bytes(photo)
            return True
    except (OSError, ValueError, subprocess.SubprocessError):
        pass
    return False


if __name__ == '__main__':
    Path('review/portraits').mkdir(exist_ok=True)
    with closing(sqlite3.connect('file:review/memorials.sqlite?mode=ro', uri=True)) as db:
        urls = [row[0] for row in db.execute("""
            SELECT DISTINCT image_ref FROM obits o JOIN candidates c ON o.id=c.obit_id
            JOIN entries e ON e.id=c.entry_id AND e.source=c.source
            WHERE o.published=1 AND e.source='survey' AND e.row_number IS NOT NULL
              AND (e.birth IS NULL OR o.birth IS NULL OR e.birth=o.birth)
              AND (e.death IS NULL OR o.death IS NULL OR e.death=o.death)
        """)]
    with ThreadPoolExecutor(5) as pool:
        print(sum(pool.map(fetch, urls)), 'of', len(urls), 'cached')
