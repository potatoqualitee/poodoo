"""Local site geometry for the map skill. All points stay in east/north metres."""

from itertools import pairwise


def edges(ring):
    return pairwise(ring if ring[0] == ring[-1] else [*ring, ring[0]])


def side(a, b, point):
    return (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0])


def on_segment(a, b, point):
    return abs(side(a, b, point)) < 1e-9 and all(
        min(u, v) <= p <= max(u, v) for u, v, p in zip(a, b, point)
    )


def inside(point, ring):
    """Return None on the perimeter so neither kind of edge is a spawn candidate."""
    x, y = point
    result = False
    for a, b in edges(ring):
        if on_segment(a, b, point):
            return None
        if (a[1] > y) != (b[1] > y) and x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]):
            result = not result
    return result


def inspect_site(data, site_id, road_ids, points):
    sites = [area for area in data["land_use"] if area["id"] == site_id]
    if len(sites) != 1 or sites[0]["geometry_type"] != "polygon" or len(sites[0]["coordinates"]) != 1:
        raise ValueError("Expected one site polygon without holes")
    ring = sites[0]["coordinates"][0]
    crossings, review = [], set()
    for road in data["roads"]:
        if road["id"] not in road_ids:
            continue
        for a, b in pairwise(road["points"]):
            for c, d in edges(ring):
                # Corner hits, overlaps and vertices on the edge need a local check.
                if (on_segment(a, b, c) or on_segment(a, b, d) or
                        on_segment(c, d, a) or on_segment(c, d, b)):
                    review.add(road["id"])
                    continue
                start, end = side(c, d, a), side(c, d, b)
                if start * end < 0 and side(a, b, c) * side(a, b, d) < 0:
                    t = start / (start - end)
                    xy = [round(u + t * (v - u), 2) for u, v in zip(a, b)]
                    crossings.append({"road_id": road["id"], "coordinates": xy})
    crossings.sort(key=lambda hit: (hit["road_id"], hit["coordinates"]))
    clear = [p for p in points if inside(p, ring) and all(
        inside(p, b["footprint"]) is False for b in data["buildings"]
    )]
    return {"boundary_crossings": crossings, "boundary_review_ids": sorted(review),
            "clear_junctions": clear}
