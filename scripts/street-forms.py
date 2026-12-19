"""Register privately annotated street observations against local aerial footprints.

Inputs and outputs stay in review/. No calls to imagery services. Run from the
project root after making a local survey, or use --test with no private files.
"""
import json
import math
import statistics
import sys
from collections import defaultdict
from pathlib import Path

median = statistics.median
root = Path("review")
forms = {"c": "cross", "a": "arch", "t": "tablet", "s": "slant", "d": "double"}


def project(view, rect):
    """Project the midpoint of the near face, including slab rotation."""
    x, y, length, width, angle = rect[:5]
    east, north = view["camera_m"]
    heading = math.radians(view["heading"])
    f = 320 / math.tan(math.radians(view["fov"] / 2))
    if view["pitch"] != 0:
        raise ValueError("This pass requires level views")
    theta = math.radians(angle)
    dx, dy = math.cos(theta), -math.sin(theta)
    # Choose the face closest to perpendicular to the camera's optical axis.
    u, v = math.sin(heading), math.cos(heading)
    if abs(u*dx + v*dy) < 2**-.5:
        dx, dy, length = -dy, dx, width
    half = math.copysign(length / 2, u*dx + v*dy)
    ex, ny = x - east - half*dx, y - north - half*dy
    depth = ex*u + ny*v
    if depth < 2:
        raise ValueError("Observation behind or too close to the camera")
    return 320 + f*(ex*v - ny*u)/depth, depth, f


def bounded(a, value, b):
    return min(b, max(a, value))


def correction(peers):
    # Fit the other landmarks in the image. Never use the target to fit itself.
    # Limit the adjustment to avoid forcing poor matches to an adjacent row.
    slopes = [(b["u"]-a["u"])/(b["p"]-a["p"]) for a in peers for b in peers
              if b["p"]-a["p"] > 120]
    scale = bounded(.83, median(slopes), 1.17) if len(slopes) >= 3 else 1.
    shift = median([s["u"]-320-scale*(s["p"]-320) for s in peers]) if len(peers) >= 3 else 0
    return scale, bounded(-32, shift, 32)


def intersect(a, b):
    """Intersection of two horizontal image rays in local metres."""
    def direction(sample):
        view, u = sample
        f = 320 / math.tan(math.radians(view["fov"] / 2))
        angle = math.radians(view["heading"]) + math.atan((u-320)/f)
        return math.sin(angle), math.cos(angle)
    ax, ay = a[0]["camera_m"]
    bx, by = b[0]["camera_m"]
    dx, dy = direction(a)
    ex, ey = direction(b)
    det = dx*ey-dy*ex
    if abs(det) < .22:
        return None
    t = ((bx-ax)*ey - (by-ay)*ex)/det
    x, y = ax+t*dx, ay+t*dy
    if t <= 0 or (x-bx)*ex + (y-by)*ey <= 0:
        return None
    return x, y


def locate_flowers(lookup, observation):
    """Triangulate the same bouquet from independent stations, in slab coordinates."""
    rays = [(lookup[r["view"]], r["u"]) for r in observation["rays"]]
    points = [p for i, a in enumerate(rays) for b in rays[:i] if (p := intersect(a, b))]
    if not points:
        return None
    px, py = map(median, zip(*points))
    if any(math.dist(p, (px, py)) > .45 for p in points):
        return None
    x, y, length, width, angle = observation["rect"][:5]
    theta = math.radians(angle)
    along = (px-x)*math.cos(theta) - (py-y)*math.sin(theta)
    across = (px-x)*math.sin(theta) + (py-y)*math.cos(theta)
    if abs(along) > length/2+.25 or abs(across) > width/2+.25:
        return None
    return round(bounded(-.5, along/length, .5), 3)


def register(lookup, survey):
    by_view = defaultdict(list)
    by_slab = defaultdict(list)
    for row in survey["picks"]:
        v = lookup[row["view"]]
        rect = row["rect"]
        p, z, f = project(v, rect)
        key = ",".join(f"{n:g}" for n in rect[:2])
        if not (0 <= row["u"] < 640 and 0 < row["rise"] < 100 and z < 28):
            raise ValueError("Observation outside review range")
        if any(s["view"] == row["view"] for s in by_slab[key]):
            raise ValueError("Duplicate view for a slab")
        entry = dict(row, p=p, depth=z, f=f, date=v["date"])
        by_slab[key].append(entry)
        by_view[row["view"]].append(entry)
    accepted, skipped = {}, []
    for key, group in by_slab.items():
        samples = []
        for s in group:
            peers = [r for r in by_view[s["view"]] if r is not s]
            scale, shift = correction(peers)
            predicted = 320 + (s["p"]-320)*scale + shift
            ratio = s["depth"]/s["f"]
            error = abs(predicted-s["u"])*ratio
            s.update(expected=round(predicted, 1), error=round(error, 2),
                     height=round(s["rise"]*ratio, 2))
            if error > .78 or abs(s["p"]-s["u"])*ratio > 2.1:
                skipped.append(s)
                continue
            samples.append(s)
        if not samples:
            continue
        def values(name):
            return {s[name] for s in samples if s.get(name)}
        heights = [s["height"] for s in samples]
        if max(heights)-min(heights) > .24:
            skipped.extend(samples)
            continue
        form = dict(height=round(median(heights),2), samples=samples)
        if all(s.get("standing") for s in samples):
            form["standing"] = True
        for field in ("marker", "flowers", "end"):
            options = values(field)
            if len(options) == 1:
                form[field] = options.pop()
        if "marker" in form:
            form["markerHeight"] = round(median(s["cap"]*s["depth"]/s["f"]
                                                for s in samples if s.get("marker")),2)
            if any(s.get("dark") for s in samples):
                form["dark"] = True
        accepted[key] = form
    # A flower visible above an intervening stone gives no height for the hidden base.
    for observation in survey.get("bouquets", []):
        key = ",".join(f"{n:g}" for n in observation["rect"][:2])
        offset = locate_flowers(lookup, observation)
        color = observation["flowers"]
        if offset is None or accepted.get(key, {}).get("flowers", color) != color:
            skipped.append(observation)
            continue
        form = accepted.setdefault(key, dict(samples=[]))
        form.update(flowers=color, flowerOffset=offset)
        for r in observation["rays"]:
            form["samples"].append(dict(r, rect=observation["rect"], flowers=color,
                                        date=lookup[r["view"]]["date"]))
    return accepted, skipped


def test():
    view = dict(camera_m=[0, 0], heading=90, fov=90, pitch=0, date="synthetic")
    face = [11, 0, 2, 1, 0]
    p, z, f = project(view, face)
    assert abs(p-320)<1e-6 and abs(z-10)<1e-6 and abs(f-320)<1e-6
    assert abs(project(dict(view, heading=0), [2,10.5,2,1,0])[0]-384)<1e-6
    second = dict(view, camera_m=[0, 5])
    x, y = intersect((view,320), (second,480))
    assert abs(x-10)<1e-6 and abs(y)<1e-6 and intersect((view,320),(view,320)) is None
    good = dict(view="first",rect=face,u=320,rise=8,marker="tablet",cap=16,standing=True)
    picks = [good, dict(good,view="other",u=480,marker="arch"),
             dict(good,rect=[11,2,2,1,0],u=590)]
    result, skipped = register({"first":view,"other":second},dict(picks=picks))
    assert len(skipped)==1 and result["11,0"]["height"]==.25
    assert "marker" not in result["11,0"]
    assert result["11,0"]["standing"]
    bouquet = dict(rect=[10, 0, 3, 1, 0], flowers="red",
                   rays=[dict(view="first", u=320), dict(view="other", u=480)])
    result, skipped = register({"first": view, "other": second},
                               dict(picks=[], bouquets=[bouquet, dict(bouquet, rect=[10, 2, 3, 1, 0])]))
    assert len(skipped) == 1 and "height" not in result["10,0"]
    assert result["10,0"]["flowerOffset"] == 0
    assert correction([dict(p=i,u=i+6) for i in [20,200,300,500]]) == (1,6)
    print("Synthetic registration checks passed")


def main():
    lookup = {v["id"]:v for v in json.loads(Path("references/kaplan/catalog/views.json").read_text())}
    survey = json.loads((root/"survey/picks.json").read_text())
    matches, skipped = register(lookup,survey)
    extra = {}
    for key, form in matches.items():
        row = form["samples"][0]
        if row.get("added"):
            extra[key] = row["rect"]
    rays = [(lookup[r["view"]],r["u"]) for r in survey["landmark"]]
    position = intersect(*rays)
    if not position or math.dist(position,survey["base"]) > 1:
        raise ValueError("Landmark failed aerial comparison")
    edits = dict(extra=list(extra.values()), omit=survey["omit"], strips=survey.get("strips", []),
                 cross=[round(n,2) for n in position])
    for filename, data in [("street-forms.json",matches),("street-edits.json",edits),
                           ("survey/unresolved.json",skipped)]:
        (root/filename).write_text(json.dumps(data,indent=2)+"\n")
    print("Matches", len(matches), "additional",len(extra), "set aside",len(skipped),
          "multiple stations",sum(len({s["view"].split("-")[0] for s in f["samples"]}) > 1
                                  for f in matches.values()))


if __name__=="__main__":
    test()
    if "--test" not in sys.argv:
        main()
