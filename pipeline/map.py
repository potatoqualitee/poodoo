"""Convert the supplied local-metre extract into a north-up map for Phaser."""

import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "kaplan-2km.json"
PREVIEW = ROOT / "game/public/generated/kaplan.json"
REPORT = ROOT / "world/generated/summary.json"


def build_map(data):
    meta = data["meta"]
    if meta["units"] != "meters" or meta["axes"] != {"x": "east", "y": "north"}:
        raise ValueError("Expected local meters, x east and y north")
    for layer in ("roads", "buildings", "places", "land_use", "water"):
        if len(data[layer]) != data["counts"][layer]:
            raise ValueError(f"Incorrect feature count for {layer}")

    bounds = data["bounds_m"]
    west, north = bounds["min_x"], bounds["max_y"]
    width, height = bounds["max_x"] - west, north - bounds["min_y"]
    if not (math.isfinite(width) and math.isfinite(height) and width > 0 and height > 0):
        raise ValueError("Invalid map bounds")

    def project(points, minimum):
        if len(points) < minimum:
            raise ValueError(f"Expected at least {minimum} points")
        # Some roofs straddle the extract boundary. Preserve them and clip in the view.
        result = []
        for x, y in points:
            if not (math.isfinite(x) and math.isfinite(y)):
                raise ValueError("Invalid map coordinate")
            result.append([round(x - west, 2), round(north - y, 2)])
        return result

    matches = [
        area for area in data["land_use"]
        if area["name"] == "Holy Rosary Cemetery" and area["subtype"] == "cemetery"
    ]
    if len(matches) != 1 or matches[0]["geometry_type"] != "polygon":
        raise ValueError("Expected one Holy Rosary Cemetery polygon")
    cemetery = matches[0]
    if len(cemetery["coordinates"]) != 1 or any(b["holes"] for b in data["buildings"]):
        raise ValueError("This preview does not support polygon holes")

    roads = []
    for road in data["roads"]:
        if not math.isfinite(road["width_m"]) or road["width_m"] <= 0:
            raise ValueError("Invalid road width")
        roads.append({
            "width": road["width_m"],
            "class": road["road_class"],
            "points": project(road["points"], 2),
        })

    return {
        "width": width,
        "height": height,
        "roads": roads,
        "buildings": [project(b["footprint"], 3) for b in data["buildings"]],
        "cemetery": project(cemetery["coordinates"][0], 3),
    }


def write_json(path, value, *, pretty=False):
    content = json.dumps(value, indent=2 if pretty else None, allow_nan=False) + "\n"
    if path.exists() and path.read_bytes() == content.encode():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def main():
    raw = SOURCE.read_bytes()
    data = json.loads(raw)
    view = build_map(data)
    report = {
        "source": SOURCE.name,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "release": data["meta"]["overture_release"],
        "bounds_m": data["bounds_m"],
        "counts": data["counts"],
        "cemetery": next(a for a in data["land_use"] if a["name"] == "Holy Rosary Cemetery"),
    }
    write_json(PREVIEW, view)
    write_json(REPORT, report, pretty=True)
    print(f"Kaplan {view['width']:g} x {view['height']:g} m | "
          f"{len(view['roads'])} roads | {len(view['buildings'])} buildings | Holy Rosary Cemetery")


if __name__ == "__main__":
    main()
