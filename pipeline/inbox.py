"""Index references locally, without copying originals or making network requests."""

import argparse
import hashlib
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GROUPS = ("locations", "buildings", "people", "videos", "memories")


def targets(inbox, only):
    if inbox.is_symlink() or inbox.resolve() != inbox.parent.resolve() / "inbox":
        raise ValueError("Check the inbox directory")
    if only is None:
        return [inbox / group for group in GROUPS]
    target = inbox.parent / only
    parts = target.relative_to(inbox).parts
    if (not parts or parts[0] not in GROUPS or any(part.startswith(".") for part in parts)
            or not target.exists() or target.resolve() != inbox.resolve().joinpath(*parts)):
        raise ValueError("Select an existing file or folder in one inbox group")
    return [target.resolve()]


def files_in(target):
    # Fail on a read error instead of mistaking an unreadable subtree for removals.
    def fail(error):
        raise error

    if target.is_file():
        yield target
        return
    for folder, dirs, names in os.walk(target, onerror=fail):
        base = Path(folder)
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and
                         (base / d).resolve() == base / d and not (base / d).is_symlink())
        for name in sorted(names):
            path = base / name
            if not name.startswith(".") and not path.is_symlink() and path.is_file():
                yield path


def scan(root, only=None, *, rehash=False):
    root = root.resolve()
    inbox = root / "inbox"
    selected = targets(inbox, only)
    manifest = root / "review/inbox.json"
    previous = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else {}
    if not isinstance(previous, dict) or not all(isinstance(item, dict) for item in previous.values()):
        raise ValueError("Check the index format")
    untouched = {}
    if only is not None:
        prefix = selected[0].relative_to(inbox).as_posix()
        untouched = {k: v for k, v in previous.items() if k != prefix and not k.startswith(prefix + "/")}
    current = {}
    changed = 0
    for target in selected:
        if target.is_symlink() or target.resolve() != target:
            raise ValueError("Check the selected directory")
        if not target.exists():
            continue
        for path in files_in(target):
            key = path.relative_to(inbox).as_posix()
            stat = path.stat()
            info = {"bytes": stat.st_size, "mtime_ns": stat.st_mtime_ns}
            old = previous.get(key, {})
            if not rehash and old.get("bytes") == stat.st_size and old.get("mtime_ns") == stat.st_mtime_ns:
                current[key] = old
                continue
            with path.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            current[key] = {**info, "sha256": digest}
            changed += digest != old.get("sha256")

    updated = untouched | current
    if updated != previous or not manifest.exists():
        manifest.parent.mkdir(parents=True, exist_ok=True)
        temp = manifest.with_suffix(".tmp")
        temp.write_text(json.dumps(updated, indent=2) + "\n", encoding="utf-8")
        temp.replace(manifest)
    return len(current), changed, len(previous.keys() - updated.keys())


class PrivateParser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, "Usage: npm run --silent inbox -- [--only inbox/group/path] [--rehash]\n")


if __name__ == "__main__":
    parser = PrivateParser(allow_abbrev=False)
    parser.add_argument("--only", help="Limit the index update and counts to one existing inbox file or folder")
    parser.add_argument("--rehash", action="store_true", help="Verify bytes even when size and time match")
    args = parser.parse_args()
    try:
        total, changed, removed = scan(ROOT, args.only, rehash=args.rehash)
    except (OSError, ValueError, RuntimeError):
        sys.exit("Intake failed. Check the inbox scope, read access and local index. No update saved.")
    print(f"{total} local references | {changed} new or changed | {removed} removed")
