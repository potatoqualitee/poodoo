"""Index references locally, without copying originals or making network requests."""

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GROUPS = ("locations", "buildings", "people", "videos", "memories")


def scan(root):
    inbox = root / "inbox"
    manifest = root / "review/inbox.json"
    previous = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else {}
    current = {}
    changed = 0
    for group in GROUPS:
        folder = inbox / group
        if folder.is_symlink() or not folder.resolve().is_relative_to(inbox.resolve()):
            continue
        for path in sorted(folder.rglob("*")):
            if path.name.startswith(".") or path.is_symlink() or not path.is_file():
                continue
            if not path.resolve().is_relative_to(folder.resolve()):
                continue
            key = path.relative_to(inbox).as_posix()
            stat = path.stat()
            info = {"bytes": stat.st_size, "mtime_ns": stat.st_mtime_ns}
            old = previous.get(key, {})
            if old.get("bytes") == stat.st_size and old.get("mtime_ns") == stat.st_mtime_ns:
                current[key] = old
                continue
            with path.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            current[key] = {**info, "sha256": digest}
            changed += digest != old.get("sha256")

    if current != previous or not manifest.exists():
        manifest.parent.mkdir(parents=True, exist_ok=True)
        temp = manifest.with_suffix(".tmp")
        temp.write_text(json.dumps(current, indent=2) + "\n", encoding="utf-8")
        temp.replace(manifest)
    return len(current), changed, len(previous.keys() - current.keys())


if __name__ == "__main__":
    total, changed, removed = scan(ROOT)
    print(f"{total} local references | {changed} new or changed | {removed} removed")
