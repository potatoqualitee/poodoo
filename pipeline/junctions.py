"""List exact vertices shared by selected lanes and the rest of the town map."""

import argparse
import json
from collections import defaultdict
from pathlib import Path

from pipeline.map import load_town
from pipeline.site import inspect_site


def find_junctions(roads, lane_ids):
    lanes = set(lane_ids)
    if not lanes or len(lanes) != len(lane_ids):
        raise ValueError("Supply each selected lane ID once")
    names = {road["id"]: road["name"] for road in roads}
    if missing := lanes.difference(names):
        raise ValueError(f"Unknown lane IDs: {sorted(missing)}")

    vertices = defaultdict(set)
    for road in roads:
        for point in road["points"]:
            vertices[tuple(point)].add(road["id"])

    junctions = []
    contacts = set()
    for point, ids in sorted(vertices.items()):
        if len(ids) < 2 or lanes.isdisjoint(ids):
            continue
        contacts.update(ids - lanes)
        junctions.append({
            "coordinates": list(point),
            "lane_ids": sorted(ids & lanes),
            "road_ids": sorted(ids - lanes),
        })
    return {"junctions": junctions, "road_names": {key: names[key] for key in sorted(contacts)}}


def check_junctions(expected, recorded):
    """Compare local coordinates and incident IDs, ignoring ordering and commentary."""
    def sorted_ids(ids):
        if not isinstance(ids, list) or not all(isinstance(item, str) for item in ids):
            raise ValueError("Expected an array of source IDs")
        return tuple(sorted(ids))

    def index(rows):
        if not isinstance(rows, list):
            raise ValueError("Expected a junctions array")
        result = {}
        for row in rows:
            coords = row["coordinates"]
            if not isinstance(coords, list) or len(coords) != 2 or any(type(n) not in (int, float) for n in coords):
                raise ValueError("Expected two numeric coordinates")
            point = tuple(coords)
            if point in result:
                raise ValueError(f"duplicate junction at {point}")
            result[point] = (sorted_ids(row["lane_ids"]), sorted_ids(row.get("road_ids", [])))
        return result.items()

    wanted, actual = index(expected), index(recorded)
    if wanted != actual:
        raise ValueError(f"missing {sorted(wanted - actual)}\nunexpected {sorted(actual - wanted)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lane_ids", nargs="+", help="Full source IDs of the lanes under study")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", type=Path, help="Compare a local overlay's junctions with the map")
    mode.add_argument("--site", help="Also inspect boundary crossings and junctions in a land-use polygon")
    args = parser.parse_args()
    try:
        data, _ = load_town()
        report = find_junctions(data["roads"], args.lane_ids)
        if args.site:
            roads = set(args.lane_ids).union(report["road_names"])
            points = [row["coordinates"] for row in report["junctions"]]
            report.update(inspect_site(data, args.site, roads, points))
        if args.check:
            overlay = json.loads(args.check.read_bytes())
            check_junctions(report["junctions"], overlay["junctions"])
            print(f"{len(report['junctions'])} shared vertices match the selected lanes")
        else:
            print(json.dumps(report, indent=2))
    except (OSError, KeyError, TypeError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
