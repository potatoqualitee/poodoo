"""Turn the private Holy Rosary headstone review into anonymous drawing recipes.

Reads review/holy-rosary-headstones/catalog/*.jsonl, written while reviewing the
June 2022 panoramas, and catalog-findagrave/*.jsonl, written from Find a Grave
grave photos. Only panorama recipes feed placement. Close views supply a
separate set of appearance overrides for the renderer. Surnames, notes and
image references stay in review/. Run from the project root, or use --test with
no private files.
"""
import json
import re
import sys
from pathlib import Path

catalog = Path("review/holy-rosary-headstones/catalog")
# Close views from Find a Grave grave photos, matched to a stone through the
# memorial linked to its directory entry.
photo_catalog = Path("review/holy-rosary-headstones/catalog-findagrave")
# Panoramas whose plot brackets were found off after review, with the batches
# that corrected for it: {"36": {"offset": "...", "corrected": ["B08"]}}.
# Optional "beyond" (metres) and "looking" ("E" or "W") limit it to those views.
checks_file = Path("review/holy-rosary-headstones/pose-checks.json")
plan_file = Path("review/holy-rosary-headstones/plan.json")
output = Path("world/holy-rosary-headstones.json")
appearance_output = Path("world/holy-rosary-marker-details.json")

colours = {"concrete", "white", "light-gray", "gray", "blue-gray", "dark-gray", "black",
           "pink", "red", "mahogany", "brown", "tan", "bronze"}
shapes = {"tablet", "serpentine", "round", "segment", "peak", "gothic", "heart",
          "double-heart", "cross", "cross-top", "celtic", "slant", "bevel", "pillow", "flat",
          "book", "double", "wave", "teardrop", "oval", "obelisk", "column", "statue", "custom"}
carvings = {"cross", "cross-rays", "crucifix", "praying-hands", "rose", "roses", "lily", "heart",
            "hearts", "rings", "mary", "sacred-heart", "jesus", "last-supper", "angel", "dove",
            "rosary", "chalice", "bible", "wheat", "vine", "tree", "sunset", "landscape", "music",
            "guitar", "fleur-de-lis", "louisiana", "deer", "duck", "fish", "boat", "horse",
            "tractor", "truck", "dog", "cat", "butterfly", "emblem", "flag", "star", "anchor",
            "sports"}
places = {"top", "center", "left", "right", "top-left", "top-right", "bottom", "border", "both"}
decorations = {"statue-mary", "statue-angel", "statue-jesus", "cross-iron", "flag", "solar-light",
               "lantern", "bench", "planter", "wreath", "figurine", "brick", "pinwheel"}
blooms = {"red", "pink", "orange", "yellow", "purple", "blue", "white"}
choices = {
    "tomb": {"slab", "ledger", "double-slab", "flush", "curb", "vault", "barrel", "coffin"},
    "end": {"E", "W", "N", "S", "center"},
    "finish": {"rough", "polished", "sawn", "weathered"},
    "base": {"rough", "polished", "sawn"},
    "width": {"narrow", "wide"},
    "height": {"low", "tall"},
    "vases": {"left", "right", "both", "center"},
    "lettering": {"dark", "light", "gold"},
}
order = ("shape", "stone", "finish", "base", "baseStone", "steps", "width", "height", "panels", "motifs",
         "photo", "lettering", "vases", "vaseStone", "flowers", "extras", "tomb", "tombStone", "end",
         "shared")
# Recurring designs that reviewers describe in notes rather than one field.
# Only the resulting vocabulary is kept; the notes never leave review/.
companion = re.compile(r"cent(?:re|er) (?:column|post|pillar|section|piece)|raised cent(?:re|er)", re.I)
medallion = re.compile(r"medallion|rosette|roundel", re.I)
# One wide companion monument over two mapped plots: "south half of the
# companion plot shared with 1820,1159". Both keys keep the card; the walk
# draws the marker once.
halves = re.compile(r"(?:(?:north|south|east|west) half of|tablet of)[^.:]*?"
                    r"(?:companion|double|monument)[^.]*?\b(\d{1,4},\d{1,4})\b"
                    r"|same monument[^.]*?\b(\d{1,4},\d{1,4})\b|\b(\d{1,4},\d{1,4})\b[^.]*?same monument", re.I)
# A headstone on stacked steps, "on a two-step rock-pitched base". Steps that
# describe the slab, ledger or platform under the plot are not the marker's.
stepped = re.compile(r"\b(two|three|2|3|double|triple)[- ](?:step|tier)(?:s|ped|ed)?\b"
                     r"(?![^.,;:]{0,30}?\b(?:slab|ledger|tomb|vault|pad|apron|curb|platform|footing)s?\b)", re.I)
# Old concrete slabs with a rounded or chamfered top, described as this plot's
# own in a sentence that does not point at a neighbour.
barrel = re.compile(r"\b(?:barrel[- ](?:top|topped|vault|vaulted|lid)|rounded barrel|half-barrel|loaf[- ]shaped|coped)", re.I)
coffin = re.compile(r"\b(?:coffin[- ]lid|hipped (?:end|edges|top|lid)|chamfered (?:all round|top edges))", re.I)
elsewhere = re.compile(r"\b(?:lies?|lie|behind|in front|nearer|beyond|neighbou?r|(?:just|to the) (?:north|south|east|west)"
                       r"|\d{2,4},\d{2,4})\b|-(?:north|south|east|west)\b", re.I)
shared_shapes = {"double", "double-heart", "book", "companion"}
# A reviewer who suspects one marker was matched to two keys says so in notes.
duplicate = re.compile(r"(?<!not a )(?<!not )duplicat|(?:may|might|could) be one plot off", re.I)
# A view from a panorama with an offset pose is trusted only when the
# reviewer corrected for it or fixed the plot from a second view.
checked = re.compile(r"triangulat|correct(?:ed|ing) for", re.I)
views = {"face": 4, "oblique": 3, "top": 3, "side": 2, "back": 1}
trust = {"high": 2, "medium": 1}


def rank(row):
    # A grave photo is taken at the stone, so it outranks a panorama view of
    # the same confidence.
    close = 1 if row.get("source") == "findagrave" else 0
    return trust.get(row.get("confidence"), 0), close, views.get(row.get("visible"), 0)


def recipe(row):
    """Return the drawable part of one review line, or None when unusable.

    Low-confidence lines may describe a neighbouring plot, so they are skipped
    rather than attributed to the wrong grave. Only the controlled vocabulary
    passes; free text never does.
    """
    shape = row.get("marker")
    if row.get("confidence") not in trust or row.get("visible") not in views or shape not in shapes:
        return None
    if duplicate.search(row.get("notes") or ""):
        return None
    stone = row.get("stone") if row.get("stone") in colours else "gray"
    out = {"shape": shape, "stone": stone}
    for field, allowed in choices.items():
        if row.get(field) in allowed:
            out[field] = row[field]
    for field in ("tombStone", "baseStone", "vaseStone"):
        if row.get(field) in colours:
            out[field] = row[field]
    if row.get("panels") in (2, 3, "2", "3"):
        out["panels"] = int(row["panels"])
    marks = [[m.get("m"), m.get("at") if m.get("at") in places else "top"]
             for m in row.get("motifs") or [] if isinstance(m, dict) and m.get("m") in carvings]
    # On a cross-shaped stone a cross "carving" at the top is the stone itself.
    if shape in ("cross", "cross-top", "celtic"):
        marks = [m for m in marks if not (m[0] == "cross" and m[1] in ("top", "center"))]
    # A carving in the centre of a cross, such as a corpus, sits at the crossing.
    if shape in ("cross", "celtic"):
        marks = [[m[0], "crossing" if m[1] == "center" else m[1]] for m in marks]
    notes = row.get("notes") or ""
    if shape in ("tablet", "double", "segment", "round") and companion.search(notes):
        out["shape"], out["panels"] = "companion", 2
    spot = "center" if shape == "cross-top" else "crossing"
    if shape in ("cross", "celtic", "cross-top") and medallion.search(notes) and not any(m[1] == spot for m in marks):
        marks.append(["rosette", spot])
    if marks:
        out["motifs"] = marks[:4]
    if out.get("tomb") in (None, "slab"):
        for sentence in re.split(r"(?<=[.;])\s+", notes):
            if elsewhere.search(sentence):
                continue
            lid = "barrel" if barrel.search(sentence) else "coffin" if coffin.search(sentence) else None
            if lid:
                out["tomb"] = lid
                break
    steps = stepped.search(notes)
    if steps and out["shape"] not in ("flat", "slant", "bevel", "pillow"):
        out["steps"] = 3 if steps.group(1).lower() in ("three", "3", "triple") else 2
        out.setdefault("base", "rough" if re.search(r"rock[- ]pitched|rough", notes, re.I) else "sawn")
    photos = {"one": 1, "two": 2}.get(row.get("photo"))
    if photos:
        out["photo"] = photos
    flowers = [f for f in dict.fromkeys(row.get("flowers") or []) if f in blooms]
    if flowers:
        out["flowers"] = flowers[:4]
    extras = [e for e in dict.fromkeys(row.get("extras") or []) if e in decorations]
    if extras:
        out["extras"] = extras
    if "vases" not in out:
        out.pop("vaseStone", None)
    if "base" not in out:
        out.pop("baseStone", None)
    return {k: out[k] for k in order if k in out}


def offset(check, view):
    """Whether a pose problem applies to this view: {"d": metres, "from": bearing
    of the camera seen from the stone}. Unknown views count as affected."""
    if not check:
        return False
    if view and "beyond" in check and view["d"] < check["beyond"]:
        return False
    if view and "looking" in check:
        east = 180 < view["from"] % 360 < 360
        return east == (check["looking"] == "E")
    return True


def merge(rows, stones, checks=None, views=None):
    """Keep the best usable line per mapped stone key."""
    best = {}
    for row in rows:
        key = row.get("key")
        if key not in stones:
            continue
        check = (checks or {}).get(str(row.get("pano")))
        view = (views or {}).get((key, row.get("pano")))
        if offset(check, view) and row.get("batch") not in check.get("corrected", []) \
                and not checked.search(row.get("notes") or ""):
            continue
        drawn = recipe(row)
        if drawn and (key not in best or rank(row) > best[key][0]):
            best[key] = rank(row), drawn, row.get("notes") or ""
    for key, (_, drawn, notes) in best.items():
        found = halves.search(notes)
        other = found and next(g for g in found.groups() if g)
        if other in best and other != key and best[other][1]["shape"] == drawn["shape"] in shared_shapes \
                and best[other][1].get("shared", key) == key and drawn.get("shared", other) == other:
            drawn["shared"], best[other][1]["shared"] = other, key
    return {key: best[key][1] for key in sorted(best, key=lambda k: tuple(map(int, k.split(","))))}


def layers(panoramas, photos, stones, checks=None, views=None):
    """Keep row availability, compass ends and shared plots independent of photos."""
    base = merge(panoramas, stones, checks, views)
    close = [dict(row, source="findagrave", end=None) for row in photos]
    combined = merge(panoramas + close, stones, checks, views)
    details = {}
    for key, drawing in combined.items():
        original = base.get(key, {})
        for field in ("end", "shared"):
            drawing.pop(field, None)
            if field in original:
                drawing[field] = original[field]
        if drawing != original:
            details[key] = drawing
    return base, details


def read(folder):
    rows = []
    for path in sorted(folder.glob("*.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rows.append(dict(json.loads(line), batch=path.stem))
    return rows


def write(recipes, path):
    # One stone per line keeps review diffs readable.
    lines = [json.dumps(k) + ": " + json.dumps(v, separators=(",", ":")) for k, v in recipes.items()]
    path.write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8")


def test():
    rows = [
        {"key": "1,2", "confidence": "high", "visible": "face", "marker": "heart", "stone": "pink",
         "finish": "rough", "base": "rough", "baseStone": "gray", "surname": "PRIVATE",
         "notes": "PRIVATE", "motifs": [{"m": "rose", "at": "left"}, {"m": "unknown-thing"}],
         "vases": "none", "vaseStone": "gray", "flowers": ["red", "red", "green"], "photo": "one"},
        {"key": "1,2", "confidence": "medium", "visible": "oblique", "marker": "tablet"},
        {"key": "3,4", "confidence": "low", "visible": "face", "marker": "cross"},
        {"key": "5,6", "confidence": "high", "visible": "hidden", "marker": "unknown"},
        {"key": "9,9", "confidence": "high", "visible": "face", "marker": "tablet"},
        {"key": "7,8", "confidence": "medium", "visible": "face", "marker": "double", "panels": 2,
         "notes": "Two tablets joined by a narrower centre column carrying a vase."},
        {"key": "8,8", "confidence": "high", "visible": "face", "marker": "cross", "stone": "white",
         "motifs": [{"m": "cross", "at": "top"}, {"m": "crucifix", "at": "center"}],
         "notes": "White cross with a round rosette medallion at the crossing."},
        {"key": "3,4", "confidence": "medium", "visible": "face", "marker": "tablet",
         "notes": "The same slab also takes the squares of a neighbour, so this may be a duplicate."},
    ]
    rows += [
        {"key": "20,30", "confidence": "high", "visible": "face", "marker": "double",
         "notes": "South half of one wide companion plot shared with 20,16: two tablets."},
        {"key": "20,16", "confidence": "medium", "visible": "face", "marker": "double"},
        {"key": "40,30", "confidence": "high", "visible": "face", "marker": "tablet",
         "notes": "North half of a wide slab shared with 40,44."},
        {"key": "40,44", "confidence": "high", "visible": "face", "marker": "tablet"},
        {"key": "45,10", "confidence": "high", "visible": "face", "marker": "cross",
         "notes": "North half of the same white double box shared with 45,20; each half has its own cross."},
        {"key": "45,20", "confidence": "high", "visible": "face", "marker": "cross",
         "notes": "White-painted concrete slab with a rounded barrel-vault top. A coffin-lid slab lies just north."},
        {"key": "45,30", "confidence": "high", "visible": "face", "marker": "tablet",
         "notes": "Old pale concrete coffin-lid slab with chamfered top edges. A barrel-topped slab lies to the east."},
        {"key": "70,10", "confidence": "high", "visible": "face", "marker": "double",
         "notes": "The box tomb itself is also mapped as 74,12 (same monument)."},
        {"key": "74,12", "confidence": "high", "visible": "face", "marker": "double"},
        {"key": "50,50", "confidence": "high", "visible": "face", "marker": "tablet",
         "notes": "Gray tablet on a three-step rock-pitched base."},
        {"key": "50,60", "confidence": "high", "visible": "face", "marker": "tablet",
         "notes": "Tablet at the end of a wide two-tier stacked slab."},
    ]
    rows += [
        {"key": "60,1", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 9, "batch": "B01"},
        {"key": "60,2", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 9, "batch": "B02"},
        {"key": "60,3", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 9, "batch": "B01",
         "notes": "Plot triangulated from two views."},
        {"key": "60,4", "confidence": "high", "visible": "face", "marker": "tablet",
         "notes": "At this range the attribution may be one plot off."},
        {"key": "61,1", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 7, "batch": "B01"},
        {"key": "61,2", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 7, "batch": "B01"},
        {"key": "61,3", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 8, "batch": "B01"},
        {"key": "61,4", "confidence": "high", "visible": "face", "marker": "tablet", "pano": 8, "batch": "B01"},
    ]
    rows += [
        {"key": "80,1", "confidence": "high", "visible": "face", "marker": "tablet", "end": "W", "pano": 3},
        {"key": "80,1", "confidence": "high", "visible": "face", "marker": "serpentine", "end": "E",
         "source": "findagrave", "finish": "rough", "notes": "PRIVATE photo note"},
        {"key": "80,2", "confidence": "high", "visible": "face", "marker": "tablet", "end": "W", "pano": 3},
        {"key": "80,2", "confidence": "low", "visible": "face", "marker": "cross", "source": "findagrave"},
        {"key": "80,3", "confidence": "medium", "visible": "face", "marker": "heart", "source": "findagrave",
         "end": "E", "surname": "PRIVATE", "file": "PRIVATE.jpg", "url": "https://example.invalid/PRIVATE",
         "memorial_id": "PRIVATE", "flowers": ["PRIVATE"], "extras": ["PRIVATE"]},
    ]
    views = {("61,1", 7): {"d": 12, "from": 270}, ("61,2", 7): {"d": 20, "from": 270},
             ("61,3", 8): {"d": 12, "from": 270}, ("61,4", 8): {"d": 12, "from": 90}}
    base, details = layers([r for r in rows if r.get("source") != "findagrave"],
                       [r for r in rows if r.get("source") == "findagrave"],
                       {"1,2", "3,4", "5,6", "7,8", "8,8", "20,30", "20,16", "40,30", "40,44", "50,50", "50,60",
                       "60,1", "60,2", "60,3", "60,4", "70,10", "74,12", "45,10", "45,20", "45,30",
                       "61,1", "61,2", "61,3", "61,4", "80,1", "80,2", "80,3"},
                {"9": {"corrected": ["B02"]}, "7": {"beyond": 18}, "8": {"looking": "E"}}, views)
    assert "80,3" not in base and base["80,1"]["shape"] == "tablet"
    assert "PRIVATE" not in json.dumps(details)
    out = {**base, **details}
    # A grave photo outranks the panorama and keeps its end; a low photo does not.
    assert out.pop("80,1") == {"shape": "serpentine", "stone": "gray", "finish": "rough", "end": "W"}, out
    assert out.pop("80,2") == {"shape": "tablet", "stone": "gray", "end": "W"}, out
    assert out.pop("80,3") == {"shape": "heart", "stone": "gray"}, out
    # A far view and an east-looking view from a flagged camera are dropped.
    assert out.pop("61,1") and "61,2" not in out and "61,3" not in out and out.pop("61,4"), out
    assert out.pop("45,10") == {"shape": "cross", "stone": "gray"}, out
    assert out.pop("45,20") == {"shape": "cross", "stone": "gray", "tomb": "barrel"}, out
    assert out.pop("45,30") == {"shape": "tablet", "stone": "gray", "tomb": "coffin"}, out
    assert out.pop("70,10")["shared"] == "74,12" and out.pop("74,12")["shared"] == "70,10", out
    assert "60,1" not in out and "60,4" not in out and out.pop("60,2") and out.pop("60,3"), out
    assert out.pop("50,50") == {"shape": "tablet", "stone": "gray", "base": "rough", "steps": 3}, out
    assert out.pop("50,60") == {"shape": "tablet", "stone": "gray"}, out
    assert out.pop("20,30")["shared"] == "20,16" and out.pop("20,16")["shared"] == "20,30", out
    assert "shared" not in out.pop("40,30") and "shared" not in out.pop("40,44"), out
    assert out.pop("7,8") == {"shape": "companion", "stone": "gray", "panels": 2}, out
    assert out.pop("8,8") == {"shape": "cross", "stone": "white", "motifs": [["crucifix", "crossing"]]}, out
    assert out == {"1,2": {"shape": "heart", "stone": "pink", "finish": "rough", "base": "rough",
                           "baseStone": "gray", "motifs": [["rose", "left"]], "photo": 1,
                           "flowers": ["red"]}}, out
    assert "PRIVATE" not in json.dumps(out)
    print("headstone recipes: synthetic check passed")


def main(argv):
    if "--test" in argv:
        return test()
    scene = json.loads(Path("world/holy-rosary-scene.json").read_text(encoding="utf-8"))
    # Hand-drawn inscriptions keep their own artwork.
    drawn = json.loads(Path("world/holy-rosary-inscriptions.json").read_text(encoding="utf-8"))
    stones = {f"{row[0]},{row[1]}" for row in scene["stones"]} - set(drawn)
    rows = read(catalog)
    if not rows:
        raise SystemExit("No panorama catalog. Existing recipes left unchanged.")
    checks = json.loads(checks_file.read_text(encoding="utf-8")) if checks_file.exists() else {}
    views = {}
    if plan_file.exists():
        for sheet in json.loads(plan_file.read_text(encoding="utf-8"))["sheets"]:
            for stone in sheet["stones"]:
                for v in stone["views"]:
                    views[(stone["key"], v["n"])] = v
    recipes, details = layers(rows, read(photo_catalog), stones, checks, views)
    write(recipes, output)
    if photo_catalog.is_dir():
        write(details, appearance_output)
    shapes_seen = {}
    for r in recipes.values():
        shapes_seen[r["shape"]] = shapes_seen.get(r["shape"], 0) + 1
    print(f"{len(rows)} review lines, {len(recipes)} recipes -> {output}")
    print(", ".join(f"{k} {v}" for k, v in sorted(shapes_seen.items(), key=lambda kv: -kv[1])))


if __name__ == "__main__":
    main(sys.argv[1:])
