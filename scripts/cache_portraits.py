import hashlib
import os
import shutil
import sqlite3
import tempfile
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
    # Ubuntu packages ImageMagick 6 as convert, Windows uses magick.
    command = 'magick' if os.name == 'nt' or shutil.which('magick') else 'convert'
    return subprocess.run([command, '-limit', 'memory', '64MiB', '-[0]', '-auto-orient',
                           '-thumbnail', '144x180>', '-strip', '-quality', '82', 'jpg:-'],
                          input=data, capture_output=True, timeout=15, check=True).stdout


def fetch(url, portraits=Path('review/portraits')):
    if not trusted(url, 'cdn.tukioswebsites.com'):
        return False
    path = portraits / (hashlib.sha256(url.encode()).hexdigest()+'.jpg')
    if path.exists() and path.stat().st_size:
        return True
    try:
        with build_opener(Direct).open(Request(url, headers={'User-Agent':'Mozilla/5.0'}), timeout=12) as res:
            data = res.read(10000000)
        photo = thumbnail(data)
        if photo:
            with tempfile.NamedTemporaryFile(dir=portraits, delete=False) as temp:
                temp.write(photo)
            Path(temp.name).replace(path)
            return True
    except (OSError, ValueError, subprocess.SubprocessError):
        pass
    return False


def cache(folder, portraits):
    portraits.mkdir(exist_ok=True)
    with closing(sqlite3.connect((folder / 'memorials.sqlite').as_uri() + '?mode=ro', uri=True)) as db:
        urls = [row[0] for row in db.execute("""
            SELECT DISTINCT image_ref FROM obits o JOIN candidates c ON o.id=c.obit_id
            JOIN entries e ON e.id=c.entry_id AND e.source=c.source
            WHERE o.published=1 AND e.source='survey' AND e.row_number IS NOT NULL
              AND (e.birth IS NULL OR o.birth IS NULL OR e.birth=o.birth)
              AND (e.death IS NULL OR o.death IS NULL OR e.death=o.death)
        """)]
    urls = [url for url in urls if trusted(url, 'cdn.tukioswebsites.com')]
    with ThreadPoolExecutor(5) as pool:
        return sum(pool.map(lambda url: fetch(url, portraits), urls)), len(urls)


if __name__ == '__main__':
    folder = Path(__file__).resolve().parents[1] / 'review'
    count, total = cache(folder, folder / 'portraits')
    print(count, 'of', total, 'cached')
