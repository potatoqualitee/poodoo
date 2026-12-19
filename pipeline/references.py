"""Build the offline Kaplan reference library. No network or imagery processing."""

import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
import stat
import sys
import tempfile

from .map import ROOT

AERIAL = Path("world/reference-data/kaplan-all-buildings-aerial/kaplan-all-buildings-aerial")
STREET = Path("review/kaplan-streetview/2026-12")
LIBRARY = Path("references/kaplan")
TEMPLATE = Path(__file__).with_name("references.html")
MONTH = STREET.name
CELL = 40
REACH = 65


class LibraryError(Exception):
    """Only these messages are safe to print for private data."""


def require(condition, message):
    if not condition:
        raise LibraryError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def read(path):
    return json.loads(path.read_bytes())


def load_map(root):
    base = (root / "kaplan-2km.json").read_bytes()
    west = (root / "world/kaplan-west.json").read_bytes()
    folder = root / "world/generated"
    summary = read(folder / "summary.json")
    placement = (folder / "placement.json").read_bytes()
    require(summary["combined_sha256"] == sha(base + west), "Rebuild the placement map.")
    return json.loads(base), json.loads(placement), summary["combined_sha256"], sha(placement)


def aerial_index(root, base, town):
    folder = root / AERIAL
    data = read(folder / "buildings.json")
    meta = data["meta"]
    require(data["origin"] == base["origin"] and meta["axes"] == {"x": "east", "y": "north"}
            and meta["units"] == "meters" and meta["overture_release"] == base["meta"]["overture_release"],
            "Aerial origin, axes or map release changed.")
    mapped = {b["id"]: b for b in town["buildings"]}
    originals = {b["id"] for b in base["buildings"]}
    require(len(data["buildings"]) == len(originals) and
            {b["id"] for b in data["buildings"]} == originals, "Incomplete or repeated aerial building ID.")
    require({p.stem for p in (folder / "images").glob("*.jpg")} == originals,
            "Missing or unlisted aerial image.")
    crops = {}
    for item in data["buildings"]:
        uid = item["id"]
        require(uid in mapped and all(item[k] == mapped[uid][k] for k in ("center", "footprint")),
                "Aerial geometry differs from the city footprint.")
        crop = item["aerial"]
        left, bottom, right, top = crop["crop_bounds_m"]
        w, h = crop["size_px"]
        require(item["aerial_image"] == f"images/{uid}.jpg" and crop["orientation"].startswith("north up")
                and w == h == 512 and abs(right - left - crop["crop_side_m"]) < 0.02
                and abs(top - bottom - crop["crop_side_m"]) < 0.02
                and abs(crop["meters_per_pixel"] * w - crop["crop_side_m"]) < 0.03,
                "Invalid aerial image path, scale or orientation.")
        # The crop is centred on the bounding box. The building centre may be elsewhere.
        pixels = [[round((x - left) * w / (right - left), 3),
                   round((top - y) * h / (top - bottom), 3)] for x, y in item["footprint"]]
        require(all(0 <= x <= w and 0 <= y <= h for x, y in pixels), "Footprint outside aerial crop.")
        crops[uid] = {"bounds_m": crop["crop_bounds_m"], "size_px": [w, h], "footprint_px": pixels,
                      "source": crop["source"], "meters_per_pixel": crop["meters_per_pixel"],
                      "estimated_road_id": item["road_facing"]["nearest_road_id"]}
    return crops


def street_index(root, origin, map_hash, roads):
    folder = root / STREET
    images = folder / "images"
    plan = read(folder / "plan.json")
    status = read(folder / "status.json")
    report = read(folder / "verification.json")
    require(plan["month"] == MONTH and plan["hash"].lower() == map_hash,
            "Street plan does not match the placement map. Keep the original plan.")
    require(status["finished"] and status["saved"] == report["verified"] > 0,
            "Use the completed, verified street archive.")
    views, angles, total = [], set(), 0
    for sidecar in sorted(images.glob("*.json")):
        raw = sidecar.read_bytes()
        record = json.loads(raw)
        if record["status"] == "unavailable":
            continue
        key = sidecar.stem
        require(re.fullmatch(r"k\d{5}-h\d{3}", key) and record["status"] == "saved"
                and record["id"] == key and record["image"] == key + ".jpg"
                and not re.search(rb"key=|apikey", raw, re.I), "Invalid street photo record.")
        req, meta, point = record["request"], record["metadata"], record["point"]
        angle = (meta["pano_id"], req["heading"])
        require(req["id"] == key and req["pano"] == angle[0] and meta["status"] == "OK"
                and int(key[-3:]) == angle[1] and 0 <= angle[1] < 360 and 0 < req["fov"] < 180
                and angle not in angles and point["roadId"] in roads
                and point["roadId"] == plan["points"][int(key[1:6])]["roadId"],
                "Street camera, sample or road mismatch.")
        angles.add(angle)
        position = meta["location"]
        x = (position["lng"] - origin["lon"]) * 96482.85
        y = (position["lat"] - origin["lat"]) * 110852.73
        require(math.isfinite(x + y), "Invalid camera position.")
        photo = sidecar.with_suffix(".jpg")
        total += photo.stat().st_size
        views.append({"id": key, "camera_m": [round(x, 3), round(y, 3)], "heading": angle[1],
                      "fov": req["fov"], "pitch": req["pitch"], "date": meta.get("date"),
                      "road": point["roadId"], "image": f"street/{MONTH}/{key[:4]}/{key}.jpg",
                      "sha256": record["sha256"].lower(), "sidecar_sha256": sha(raw)})
    require(report["verified"] == len(views) and total == report["imageBytes"]
            and {v["id"] for v in views} == {p.stem for p in images.glob("*.jpg")},
            "Street photo count or size disagrees with archive verification.")
    return views


def cells(points):
    xs, ys = zip(*points)
    for i in range(math.floor(min(xs) / CELL), math.floor(max(xs) / CELL) + 1):
        for j in range(math.floor(min(ys) / CELL), math.floor(max(ys) / CELL) + 1):
            yield i, j


def edges(points):
    return zip(points, points[1:] + points[:1])


def crosses(a, b, polygon):
    """A first-pass occlusion test, ignoring height, trees and boundary grazes."""
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])

    return any(side(a, b, p) * side(a, b, q) < 0 and side(p, q, a) * side(p, q, b) < 0
               for p, q in edges(polygon))


def rank_views(buildings, views):
    cameras, blocks = defaultdict(list), defaultdict(set)
    for view in views:
        cameras[next(cells([view["camera_m"]]))].append(view)
    polygons = {b["id"]: b["footprint"] for b in buildings}
    for uid, polygon in polygons.items():
        for cell in cells(polygon):
            blocks[cell].add(uid)
    for b in buildings:
        x, y = b["center"]
        candidates = []
        for cell in cells([(x - REACH, y - REACH), (x + REACH, y + REACH)]):
            for view in cameras[cell]:
                a, c = view["camera_m"]
                distance = math.hypot(x - a, y - c)
                if not 0 < distance <= REACH:
                    continue
                bearing = math.degrees(math.atan2(x - a, y - c))
                delta = (bearing - view["heading"] + 180) % 360 - 180
                if abs(delta) > view["fov"] / 2:
                    continue
                ray = [view["camera_m"], b["center"]]
                others = set().union(*(blocks[k] for k in cells(ray))) - {b["id"]}
                if any(crosses(*ray, polygons[uid]) for uid in others):
                    continue
                score = distance + 0.65 * abs(delta)
                candidates.append((score, view["id"], round(distance, 1), round(delta, 1)))
        # Retain all plausible perspectives, but put different camera positions first.
        seen, first, rest = set(), [], []
        for _, key, distance, delta in sorted(candidates):
            (rest if key[:6] in seen else first).append({
                "view": key, "distance_m": distance, "offset_deg": delta})
            seen.add(key[:6])
        b["possible_views"] = first + rest


def prepare(root):
    base, town, digest, map_hash = load_map(root)
    buildings = sorted(town["buildings"], key=lambda b: b["id"])
    roads = {r["id"]: r for r in town["roads"]}
    keys = [b["id"][:8].upper() for b in buildings]
    require(len(set(keys)) == len(keys) and all(re.fullmatch(r"[0-9A-F]{8}", key) for key in keys)
            and all(re.fullmatch(r"[0-9a-f-]{36}", b["id"]) for b in buildings),
            "Invalid or ambiguous building key.")
    crops = aerial_index(root, base, town)
    views = street_index(root, base["origin"], map_hash, roads)
    rank_views(buildings, views)
    for key, b in zip(keys, buildings):
        b["key"] = key
        b["folder"] = f"buildings/{key[0]}/{key}"
        b["aerial"] = crops.get(b["id"])
        if b["aerial"]:
            b["aerial"]["image"] = b["folder"] + "/aerial.jpg"
    stats = {"buildings": len(buildings), "roads": len(roads), "aerials": len(crops),
             "without_aerial": len(buildings) - len(crops), "street_photos": len(views),
             "both_sources": sum(bool(b["aerial"] and b["possible_views"]) for b in buildings),
             "neither_source": sum(not b["aerial"] and not b["possible_views"] for b in buildings),
             "cameras": len({v["id"][:6] for v in views}),
             "with_possible_views": sum(bool(b["possible_views"]) for b in buildings),
             "without_possible_views": sum(not b["possible_views"] for b in buildings),
             "unlinked_photos": len(views) - len({v["view"] for b in buildings for v in b["possible_views"]})}
    return {"version": 1, "map_sha256": digest, "archive": MONTH, "counts": stats,
            "bounds": town["bounds_m"], "roads": town["roads"], "buildings": buildings, "views": views}



def publish(root, data, check):
    """Check all sources and local changes before updating generated files."""
    library = root / LIBRARY
    ledger = library / "catalog/files.json"
    files, changes, checked = {}, [], set()

    def local(target):
        for path in (target, *target.parents):
            if path == root or path in checked:
                break
            checked.add(path)
            try:
                info = path.lstat()
            except FileNotFoundError:
                continue
            require(not stat.S_ISLNK(info.st_mode) and not
                    (getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT),
                    "Keep library files and folders local without links.")

    local(ledger)
    previous = read(ledger) if ledger.exists() else {}

    def register(relative, content, expected=None):
        target = library / relative
        local(target)
        payload = content.read_bytes() if isinstance(content, Path) else content
        fingerprint = sha(payload)
        if expected is not None:
            require(expected == fingerprint, "Street photo or sidecar checksum mismatch.")
        if target.suffix == ".jpg":
            require(payload.startswith(b"\xff\xd8") and payload.endswith(b"\xff\xd9"), "Invalid JPEG.")
        files[relative] = fingerprint
        if target.exists():
            current = sha(target.read_bytes())
            if current == fingerprint:
                return
            require(previous.get(relative) == current, "A library file has local edits. Preserve them before rebuilding.")
        changes.append((target, content, fingerprint))

    for b in data["buildings"]:
        if crop := b["aerial"]:
            register(crop["image"], root / AERIAL / "images" / (b["id"] + ".jpg"))
            crop["sha256"] = files[crop["image"]]
        record = {"version": 1, "map_sha256": data["map_sha256"], **b}
        register(b["folder"] + "/record.json", (json.dumps(record, indent=2) + "\n").encode())
    for v in data["views"]:
        source = root / STREET / "images" / (v["id"] + ".jpg")
        register(v["image"], source, v["sha256"])
        register(v["image"][:-4] + ".json", source.with_suffix(".json"), v["sidecar_sha256"])

    for name, value in (("summary", {k: v for k, v in data.items() if k not in ("views", "buildings", "roads")}),
                        ("views", data["views"]), ("buildings", data["buildings"]), ("roads", data["roads"])):
        register(f"catalog/{name}.json", (encode(value) + "\n").encode())
    # Embed only JSON, never execute a script from the source directories.
    template = TEMPLATE.read_text(encoding="utf-8")
    page = template.replace("<!--CATALOG-->", encode(data).replace("<", "\\u003c"))
    register("index.html", page.encode())
    register("README.md", TEMPLATE.with_suffix(".md").read_bytes())
    require(not (previous.keys() - files.keys()), "Source coverage decreased. Preserve the existing library and inspect the inputs.")
    manifest = (encode(files) + "\n").encode()
    if not ledger.exists() or ledger.read_bytes() != manifest:
        changes.append((ledger, manifest, sha(manifest)))
    if check:
        require(not changes, "Library missing or out of date. Run npm run references.")
        return 0
    for target, content, fingerprint in changes:
        target.parent.mkdir(parents=True, exist_ok=True)
        payload = content.read_bytes() if isinstance(content, Path) else content
        require(sha(payload) == fingerprint, "A source changed during the build. Recheck the archive.")
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temp:
            temp.write(payload)
        Path(temp.name).replace(target)
    return len(changes)


def build(root, check=False):
    data = prepare(root)
    return {**data["counts"], "files_written": publish(root, data, check)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify sources and library without writing")
    args = parser.parse_args()
    if not (ROOT / AERIAL / "buildings.json").is_file() or not (ROOT / STREET / "verification.json").is_file():
        sys.exit("Missing local source folders. See docs/references.md for offline setup.")
    try:
        print(json.dumps(build(ROOT, args.check), indent=2))
    except LibraryError as error:
        sys.exit(str(error))
    except (OSError, ValueError, TypeError, IndexError, KeyError, AttributeError):
        sys.exit("Check the two local archives, map and write access. See docs/references.md.")


if __name__ == "__main__":
    main()
