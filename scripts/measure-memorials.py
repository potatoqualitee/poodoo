"""Estimate slab relief from local USGS point-cloud tiles. No network access.

Use --test for generated examples. With local COPC tiles, write a candidate to
review/ only. A surface estimate cannot determine a grave or a person's identity.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree


def crop_tiles(paths):
    import laspy
    from laspy.copc import Bounds
    from pyproj import Transformer

    # Bayou Nezpique block 6 uses NAD83(2011) / UTM zone 15N.
    project = Transformer.from_crs(6344, 6318, always_xy=True)
    for path in paths:
        with laspy.CopcReader.open(path) as reader:
            crs = reader.header.parse_crs()
            if crs is None or crs.to_2d().to_epsg() != 6344:
                raise ValueError("Check the point cloud coordinate system")
            tile = reader.query(bounds=Bounds(np.array([568836, 3320065]), np.array([569255, 3320370])))
            lon, lat = project.transform(tile.x, tile.y)
            x = (lon + 92.286015) * 96482.85
            y = (lat - 30.003188) * 110852.73
            # Retain unclassified surfaces and ground, excluding noise and high vegetation.
            keep = np.isin(tile.classification, [1, 2]) & (tile.z > 2) & (tile.z < 19)
            yield np.column_stack((x, y, tile.z))[keep]


def shift(x, y):
    # Local translation from the NAIP grid to the April 2018 tiles. Fitted on
    # a 5 cm grid by maximizing raised returns inside the slab edges per block.
    north = y >= 831
    if x < 191:
        return (.20 if north else .25), .05
    if x < 254:
        return (.15 if north else .30), 0
    return (.35 if north else .40), .05


def surface(x, y, z, length, width):
    """The coordinates are relative to the rotated footprint, along and across."""
    a, b = np.abs(x), np.abs(y)
    core = (a < .43*length) & (b < .39*width)
    nearby = (a > length/2+.18) | (b > width/2+.18)
    if core.sum() < 8 or nearby.sum() < 50:
        return None

    # Reference the low ground around this stone. Road crowns and the bases
    # of other monuments make the local mean unreliable.
    low, ground = np.percentile(z[nearby], [8, 24])
    if ground-low > .16:
        return None
    centre = np.median(z[core])
    top = core & (np.abs(z-centre) <= .09)
    if top.sum() < max(7, .60*core.sum()):
        return None
    if np.ptp(x[top]) < .46*length or np.ptp(y[top]) < .27*width or np.std(z[top]) > .05:
        return None
    level = np.median(z[top])
    if not .11 <= level-ground <= 1.55:
        return None

    # Require contrasting edges so a flat path or a roof cannot be accepted
    # merely because it covers the candidate. Check both ends of the top.
    ring = (((a < .48*length) & (b > width/2+.09) & (b < width/2+.42)) |
            ((b < .46*width) & (a > length/2+.11) & (a < length/2+.52)))
    if (ring & (level-z > .08)).sum() < max(5, .22*ring.sum()):
        return None
    halves = [z[top & (x*sign > 0)] for sign in (-1, 1)]
    if min(map(len, halves)) < 2 or abs(np.median(halves[0])-np.median(halves[1])) > .09:
        return None

    # A narrow, high group spanning part of the end is evidence for an
    # upright. It does not distinguish an arch, cross or floral arrangement.
    upright = None
    peak = (a < .5*length) & (b < .5*width) & (z > level+.26)
    if (peak.sum() >= 4 and (np.all(x[peak] > .15*length) or np.all(x[peak] < -.15*length))
            and np.ptp(x[peak]) <= .42 and np.ptp(y[peak]) >= .35
            and np.std(z[peak]) < .18):
        rise = np.percentile(z[peak], 85)-level
        if rise <= 1.6:
            upright = int(np.sign(np.median(x[peak])) * round(rise*100))
    return int(round((level-ground)*100)), upright


def match(scene, points):
    tree = cKDTree(points[:, :2])
    measurements = []
    overlap = []
    for row in scene["stones"]:
        px, py, length, width, angle, gray, *forms = row
        x, y = 18+px/8, 972-py/8
        if length < 13 or width < 7 or y > 907:
            continue
        cx, cy = np.array([x, y]) + shift(x, y)
        neighbours = tree.query_ball_point([cx, cy], 5)
        dx, dy, z = (points[neighbours]-[cx, cy, 0]).T
        c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        result = surface(dx*c-dy*s, dx*s+dy*c, z, length/8, width/8)
        if result is None:
            continue
        cm, cap = result
        if forms:
            if "height" in forms[0]:
                overlap.append((cm, forms[0]["height"]*100))
            continue
        measurements.append([px, py, cm] + ([cap] if cap else []))
    if overlap:
        model, photos = np.array(overlap).T
        difference = np.abs(model-photos)
        print("Photo comparisons", len(overlap), "absolute difference in cm, median and 90th percentile",
              np.percentile(difference, [50, 90]).round(1))
    return measurements


def test():
    gx, gy = np.meshgrid(np.arange(-3, 3, .2), np.arange(-3, 3, .2))
    x, y = gx.ravel(), gy.ravel()
    top = (np.abs(x) < 1.25) & (np.abs(y) < .6)
    z = 4.5+.35*top
    assert surface(x, y, z, 2.5, 1.2) == (35, None)
    assert surface(x, y, z*0, 2.5, 1.2) is None
    assert surface(x[:20], y[:20], z[:20], 2.5, 1.2) is None
    tip = top & (x > 1)
    z[tip] += .7
    assert surface(x, y, z, 2.5, 1.2) == (35, 70)
    assert surface(-x, y, z, 2.5, 1.2) == (35, -70)
    print("Synthetic surface checks passed")


if __name__ == "__main__":
    test()
    if sys.argv[1:] != ["--test"]:
        if len(sys.argv) != 3:
            sys.exit("Supply the two local COPC tiles or --test")
        scene = json.loads(Path("world/holy-rosary-scene.json").read_text())
        output = match(scene, np.vstack(list(crop_tiles(sys.argv[1:]))))
        print("New heights", len(output), "including possible uprights", sum(len(r) == 4 for r in output))
        Path("review").mkdir(exist_ok=True)
        Path("review/holy-rosary-relief.json").write_text(
            "[\n" + ",\n".join("  " + json.dumps(r) for r in output) + "\n]\n")
