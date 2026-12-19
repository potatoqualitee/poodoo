"""Review Holy Rosary headstones in local 360-degree street panoramas.

Local and private. Reads the saved equirectangular panoramas under
review/kaplan-streetview/holy-rosary-panos/ and, for headings, archived street
views under references/kaplan/street/. Writes only to review/holy-rosary-headstones/.
Makes no network requests. Run from the project root:

  python scripts/headstone_review.py yaw            # headings from archived views
  python scripts/headstone_review.py overlay N H    # check pano N facing heading H
  python scripts/headstone_review.py poses          # fit offset, yaw and eye height
  python scripts/headstone_review.py tiles          # two views per stone, contact sheets
  python scripts/headstone_review.py zoom S101 150 600 4
  python scripts/headstone_review.py --test         # synthetic check, no private files

Coordinates are local metres (x east, y north) from the map origin. A panorama
column x looks toward heading yaw + (x / width - 0.5) * 360, clockwise from north.
"""
import argparse
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
LON0, LAT0 = -92.286015, 30.003188
MX, MY = 96482.85, 110852.73
WEST, NORTH, PX = 18, 972, 8  # walking grid origin (metres) and pixels per metre
TILE, LABEL, MAXD = 376, 22, 30.0
PANOS = Path("review/kaplan-streetview/holy-rosary-panos")
ARCHIVE = Path("references/kaplan/street")
OUT = Path("review/holy-rosary-headstones")
SCENE = Path("world/holy-rosary-scene.json")
# A fitted pose is kept only inside these limits. Otherwise the archived yaw
# and the typical offset of the recorded position are used.
LIMITS = {"shift": 2.4, "eye": (2.05, 2.85), "turn": 3.5}
DEFAULT = {"dx": 0.3, "dy": -0.7, "eye": 2.5}


# --- panoramas -------------------------------------------------------------

def panos(folder=PANOS):
    data = json.loads((folder / "holy_rosary_panos.json").read_text(encoding="utf-8"))["panos"]
    files = sorted(f for f in os.listdir(folder) if f.endswith(".jpg"))
    for i, p in enumerate(data):
        p["n"] = i + 1
        p["file"] = str(folder / next(f for f in files if f.startswith("%02d_" % (i + 1)) and p["id"] in f))
        p["x"] = (p["lng"] - LON0) * MX
        p["y"] = (p["lat"] - LAT0) * MY
    return data


_cache = {}


def load(path, reduce=1):
    key = (path, reduce)
    if key not in _cache:
        if len(_cache) > 2:
            _cache.clear()
        im = Image.open(path)
        if reduce > 1:
            im.draft("RGB", (im.width // reduce, im.height // reduce))
        _cache[key] = np.asarray(im.convert("RGB"))
    return _cache[key]


def render(img, heading, pitch=0.0, fov=60.0, w=1200, h=800, yaw=0.0):
    """Perspective view from an equirectangular image. Positive pitch looks up."""
    H, W = img.shape[:2]
    f = (w / 2) / math.tan(math.radians(fov) / 2)
    X, Y = np.meshgrid(np.arange(w) - (w - 1) / 2, np.arange(h) - (h - 1) / 2)
    p = math.radians(pitch)
    y2 = Y * math.cos(p) - f * math.sin(p)
    z2 = Y * math.sin(p) + f * math.cos(p)
    lon = np.degrees(np.arctan2(X, z2)) + heading - yaw
    lat = np.degrees(np.arctan2(-y2, np.hypot(X, z2)))
    u = ((lon / 360 + 0.5) % 1) * W - 0.5
    v = (0.5 - lat / 180) * H - 0.5
    u0 = np.floor(u).astype(int)
    v0 = np.clip(np.floor(v).astype(int), 0, H - 2)
    du = (u - u0)[..., None]
    dv = np.clip(v - v0, 0, 1)[..., None]
    u0 %= W
    u1 = (u0 + 1) % W
    a, b = img[v0, u0].astype(np.float32), img[v0, u1].astype(np.float32)
    c, e = img[v0 + 1, u0].astype(np.float32), img[v0 + 1, u1].astype(np.float32)
    out = (a * (1 - du) + b * du) * (1 - dv) + (c * (1 - du) + e * du) * dv
    return out.clip(0, 255).astype(np.uint8)


def project(px, py, cam, heading, pitch, fov, w, h, eye=2.5, height=0.0):
    """A point in local metres to view pixels (u, v, depth), or None behind."""
    dx, dy = px - cam[0], py - cam[1]
    hd, pt = math.radians(heading), math.radians(pitch)
    forward = dx * math.sin(hd) + dy * math.cos(hd)
    right = dx * math.cos(hd) - dy * math.sin(hd)
    down = eye - height
    yc = down * math.cos(pt) + forward * math.sin(pt)
    zc = -down * math.sin(pt) + forward * math.cos(pt)
    if zc <= 0.1:
        return None
    f = (w / 2) / math.tan(math.radians(fov) / 2)
    return (w - 1) / 2 + f * right / zc, (h - 1) / 2 + f * yc / zc, zc


def bearing(dx, dy):
    return math.degrees(math.atan2(dx, dy)) % 360


def stones(scene=SCENE):
    rows = json.loads(Path(scene).read_text(encoding="utf-8"))["stones"]
    return [{"key": f"{r[0]},{r[1]}", "x": WEST + r[0] / PX, "y": NORTH - r[1] / PX,
             "len": r[2] / PX, "wid": r[3] / PX, "angle": r[4],
             "form": r[6] if len(r) > 6 and isinstance(r[6], dict) else {}} for r in rows]


def corners(s, height=0.3):
    ang = math.radians(s["angle"])
    ux, uy = math.cos(ang), -math.sin(ang)
    vx, vy = -uy, ux
    for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
        yield (s["x"] + a * s["len"] / 2 * ux + b * s["wid"] / 2 * vx,
               s["y"] + a * s["len"] / 2 * uy + b * s["wid"] / 2 * vy, height)


def font(size, bold=False):
    try:
        return ImageFont.truetype("arialbd.ttf" if bold else "arial.ttf", size)
    except OSError:
        return ImageFont.load_default()


# --- headings and poses ----------------------------------------------------

def gradient(a):
    a = a.astype(np.float32).mean(-1)
    gx, gy = np.zeros_like(a), np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]
    gy[1:-1] = a[2:] - a[:-2]
    g = np.hypot(gx, gy)
    return (g - g.mean()) / (g.std() + 1e-6)


def archived(archive=ARCHIVE):
    """Archived 640x480 views by panorama id: (image path, heading)."""
    views = {}
    for sidecar in archive.glob("*/*/*.json"):
        try:
            data = json.loads(sidecar.read_text(encoding="utf-8"))
            pano_id, heading = data["metadata"]["pano_id"], data["request"]["heading"]
            fov = data["request"].get("fov", 100)
        except (KeyError, ValueError, TypeError):
            continue
        image = sidecar.with_suffix(".jpg")
        if image.exists() and fov == 100:
            views.setdefault(pano_id, []).append((str(image), float(heading)))
    return views


def match_yaw(img, refs):
    """Yaw that best aligns gradient images of views with known headings."""
    def score(yaw):
        return sum((gradient(render(img, heading, 0, 100, 160, 120, yaw)[10:-20]) * g).mean()
                   for heading, g in refs) / len(refs)
    coarse = np.array([score(y) for y in range(360)])
    best = int(coarse.argmax())
    fine = max((score(best + d), best + d) for d in np.arange(-1, 1.01, 0.1))
    others = np.r_[coarse[:max(0, best - 10)], coarse[best + 11:]]
    return round(float(fine[1]) % 360, 2), round(float(fine[0]), 3), round(float(others.max()), 3)


def yaw_step(args):
    views = archived(Path(args.archive))
    out = {}
    for p in panos(Path(args.panos)):
        if p["id"] not in views:
            continue
        img = load(p["file"], 8)
        refs = []
        for path, heading in views[p["id"]]:
            ref = np.asarray(Image.open(path).convert("RGB").resize((160, 120), Image.BILINEAR))
            refs.append((heading, gradient(ref[10:-20])))  # skip the watermark band
        yaw, score, runner = match_yaw(img, refs)
        out[p["id"]] = {"n": p["n"], "yaw": yaw, "score": score, "runner_up": runner, "views": len(refs)}
        print(p["n"], out[p["id"]], flush=True)
    write(Path(args.out) / "yaw.json", out)


def paleness(img):
    f = img.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    return (r + g + b) / 3 - 1.5 * np.maximum(0, g - (r + b) / 2) - 0.8 * np.maximum(0, (r + g) / 2 - b - 25)


def samples(p, all_stones, rmin=3.5, rmax=26):
    pts = []
    for s in all_stones:
        if not rmin < math.hypot(s["x"] - p["x"], s["y"] - p["y"]) < rmax:
            continue
        h = s["form"].get("height", 0.25)
        ang = math.radians(s["angle"])
        ux, uy = math.cos(ang), -math.sin(ang)
        vx, vy = -uy, ux
        for a in (-0.3, -0.1, 0.1, 0.3):
            for b in (-0.22, 0.22):
                pts.append((s["x"] + a * s["len"] * ux + b * s["wid"] * vx,
                            s["y"] + a * s["len"] * uy + b * s["wid"] * vy, h))
    return np.array(pts)


def landing(score_img, p, pts, dx, dy, yaw, eye):
    """Mean paleness where slab-top sample points land: slabs are pale, grass is not."""
    H, W = score_img.shape
    X, Y = pts[:, 0] - (p["x"] + dx), pts[:, 1] - (p["y"] + dy)
    az = np.degrees(np.arctan2(X, Y))
    el = np.degrees(np.arctan2(pts[:, 2] - eye, np.hypot(X, Y)))
    u = ((((az - yaw) / 360 + 0.5) % 1) * W).astype(int) % W
    v = np.clip(((0.5 - el / 180) * H).astype(int), 0, H - 1)
    return float(score_img[v, u].mean())


def fit_pose(score_img, p, pts, yaw0):
    best = (-1e9,)
    for eye in (2.2, 2.5, 2.8):
        for turn in np.arange(-5, 5.01, 0.5):
            for dx in np.arange(-3, 3.01, 0.5):
                for dy in np.arange(-3, 3.01, 0.5):
                    s = landing(score_img, p, pts, dx, dy, yaw0 + turn, eye)
                    if s > best[0]:
                        best = (s, dx, dy, yaw0 + turn, eye)
    _, dx0, dy0, yaw1, eye0 = best
    for eye in np.arange(eye0 - 0.2, eye0 + 0.21, 0.1):
        for turn in np.arange(-0.6, 0.61, 0.15):
            for dx in np.arange(-0.6, 0.61, 0.15):
                for dy in np.arange(-0.6, 0.61, 0.15):
                    s = landing(score_img, p, pts, dx0 + dx, dy0 + dy, yaw1 + turn, eye)
                    if s > best[0]:
                        best = (s, dx0 + dx, dy0 + dy, yaw1 + turn, eye)
    _, dx, dy, yaw, eye = best
    return {"dx": round(float(dx), 2), "dy": round(float(dy), 2), "yaw": round(float(yaw) % 360, 2),
            "eye": round(float(eye), 2)}


def accept(fit, yaw0):
    turn = abs((fit["yaw"] - yaw0 + 180) % 360 - 180)
    return (max(abs(fit["dx"]), abs(fit["dy"])) <= LIMITS["shift"]
            and LIMITS["eye"][0] <= fit["eye"] <= LIMITS["eye"][1] and turn <= LIMITS["turn"])


def poses_step(args):
    out_dir = Path(args.out)
    yaws = {k: v["yaw"] for k, v in json.loads((out_dir / "yaw.json").read_text()).items()}
    overrides = out_dir / "yaw-overrides.json"
    # Hand-checked headings, by panorama number, for views without archive matches.
    manual = json.loads(overrides.read_text()) if overrides.exists() else {}
    all_stones = stones()
    result = {}
    for p in panos(Path(args.panos)):
        yaw0 = manual.get(str(p["n"]), yaws.get(p["id"]))
        if yaw0 is None:
            print(p["n"], "no heading: add it to yaw-overrides.json after an overlay check")
            continue
        pts = samples(p, all_stones)
        pose = dict(DEFAULT, yaw=yaw0, src="default")
        if len(pts) >= 40:
            fit = fit_pose(paleness(load(p["file"], 4)), p, pts, yaw0)
            if accept(fit, yaw0):
                pose = dict(fit, src="fit")
        result[p["id"]] = pose
        print(p["n"], pose, flush=True)
    write(out_dir / "poses.json", result)


def overlay_step(args):
    """Mark every mapped stone within 25 m, to check a heading by eye."""
    p = {q["n"]: q for q in panos(Path(args.panos))}[args.n]
    poses = json.loads((Path(args.out) / "poses.json").read_text()) if (Path(args.out) / "poses.json").exists() else {}
    pose = poses.get(p["id"], dict(DEFAULT, yaw=args.yaw or 0))
    yaw = args.yaw if args.yaw is not None else pose["yaw"]
    cam = (p["x"] + pose["dx"], p["y"] + pose["dy"])
    w, h, pitch, fov = 1500, 1000, -8, 50
    im = Image.fromarray(render(load(p["file"]), args.heading, pitch, fov, w, h, yaw))
    draw = ImageDraw.Draw(im)
    for s in stones():
        if math.hypot(s["x"] - cam[0], s["y"] - cam[1]) > 25:
            continue
        r = project(s["x"], s["y"], cam, args.heading, pitch, fov, w, h, pose["eye"], 0.3)
        if r and 0 <= r[0] < w and 0 <= r[1] < h:
            draw.ellipse([r[0] - 4, r[1] - 4, r[0] + 4, r[1] + 4], outline=(255, 0, 255), width=2)
            draw.text((r[0] + 6, r[1] - 8), s["key"], fill=(255, 255, 0), font=font(15, True),
                      stroke_width=2, stroke_fill=(0, 0, 0))
    path = Path(args.out) / "overlays" / f"p{args.n:02d}_h{int(args.heading):03d}_y{yaw:g}.jpg"
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, quality=88)
    print(path)


# --- tiles and contact sheets ----------------------------------------------

def plan(all_panos, poses, all_stones):
    """Up to two views per stone: nearest from the west and from the east,
    since markers face along the east-west slabs; otherwise the nearest views
    at least 35 degrees apart."""
    usable = [p for p in all_panos if p["id"] in poses]
    plans = []
    for s in all_stones:
        found = []
        for p in usable:
            d = math.hypot(s["x"] - p["x"], s["y"] - p["y"])
            if 3 <= d <= MAXD:
                found.append((d, bearing(p["x"] - s["x"], p["y"] - s["y"]), p["n"]))
        if not found:
            continue
        found.sort()
        views = [g[0] for g in ([c for c in found if 205 <= c[1] <= 335], [c for c in found if 25 <= c[1] <= 155]) if g]
        for c in found:
            if len(views) >= 2:
                break
            if all(c[2] != v[2] and abs((c[1] - v[1] + 180) % 360 - 180) > 35 for v in views):
                views.append(c)
        views = sorted(views)[:2]
        plans.append({"key": s["key"], "stone": s,
                      "views": [{"n": n, "d": round(d, 1), "from": round(b)} for d, b, n in views]})
    return plans


def aim(p, pose, s):
    cam = (p["x"] + pose["dx"], p["y"] + pose["dy"])
    dx, dy = s["x"] - cam[0], s["y"] - cam[1]
    d = math.hypot(dx, dy)
    fov = max(7.0, min(38.0, math.degrees(2 * math.atan((max(s["len"], s["wid"]) + 1.0) / 2 / d))))
    return cam, bearing(dx, dy), math.degrees(math.atan2(0.6 - pose["eye"], d)), fov, d


def tile(img, p, pose, s):
    cam, heading, pitch, fov, _ = aim(p, pose, s)
    im = Image.fromarray(render(img, heading, pitch, fov, TILE, TILE, pose["yaw"]))
    draw = ImageDraw.Draw(im)
    for x, y, z in corners(s):
        r = project(x, y, cam, heading, pitch, fov, TILE, TILE, pose["eye"], z)
        if r and -20 < r[0] < TILE + 20 and -20 < r[1] < TILE + 20:
            draw.rectangle([r[0] - 2, r[1] - 2, r[0] + 2, r[1] + 2], fill=(255, 0, 255))
    side = lambda h: "NESW"[int(((h + 45) % 360) // 90)]
    return im, {"heading": round(heading, 1), "left": side(heading - 90), "right": side(heading + 90)}


def render_pano(job):
    p, pose, items, out = job
    img = load(p["file"])
    done = []
    for key, s in items:
        im, meta = tile(img, p, pose, s)
        path = Path(out) / "tiles" / f"{key.replace(',', '_')}__p{p['n']:02d}.jpg"
        im.save(path, quality=90)
        done.append((key, p["n"], dict(meta, path=str(path))))
    return done


def sheets(plans, metas, out):
    (out / "sheets").mkdir(parents=True, exist_ok=True)
    # 12 m bands north to south, then west to east, so neighbours share sheets.
    plans.sort(key=lambda q: (int((NORTH - q["stone"]["y"]) // 12), q["stone"]["x"]))
    index = []
    for i in range(0, len(plans), 4):
        group = plans[i:i + 4]
        sheet = Image.new("RGB", (TILE * 2, (TILE + LABEL) * 4), (24, 24, 32))
        draw = ImageDraw.Draw(sheet)
        sid = f"S{i // 4 + 1:03d}"
        for r, q in enumerate(group):
            y0 = r * (TILE + LABEL)
            draw.text((6, y0 + 3), q["key"], fill=(255, 235, 90), font=font(16, True))
            for c, v in enumerate(q["views"]):
                m = metas.get((q["key"], v["n"]))
                if m:
                    sheet.paste(Image.open(m["path"]), (c * TILE, y0 + LABEL))
                    caption = f"p{v['n']:02d} {v['d']}m  {m['left']}<  >{m['right']}"
                    draw.text((c * TILE + (130 if c == 0 else 8), y0 + 4), caption, fill=(220, 220, 230), font=font(13))
        path = out / "sheets" / f"{sid}.jpg"
        sheet.save(path, quality=88)
        index.append({"sheet": sid, "path": str(path), "stones": [
            {"key": q["key"], "views": [dict(v, **{k: metas[(q["key"], v["n"])][k] for k in ("heading", "left", "right")})
                                        for v in q["views"] if (q["key"], v["n"]) in metas]} for q in group]})
    return index


def tiles_step(args):
    out = Path(args.out)
    (out / "tiles").mkdir(parents=True, exist_ok=True)
    poses = json.loads((out / "poses.json").read_text())
    all_panos = panos(Path(args.panos))
    plans = plan(all_panos, poses, stones())
    print("stones", len(plans), "tiles", sum(len(q["views"]) for q in plans))
    by_pano = {}
    for q in plans:
        for v in q["views"]:
            by_pano.setdefault(v["n"], []).append((q["key"], q["stone"]))
    jobs = [(p, poses[p["id"]], by_pano[p["n"]], str(out)) for p in all_panos if p["n"] in by_pano]
    metas = {}
    with ProcessPoolExecutor(6) as pool:
        for done in pool.map(render_pano, jobs):
            for key, n, meta in done:
                metas[(key, n)] = meta
    index = sheets(plans, metas, out)
    write(out / "plan.json", {"stones": [{"key": q["key"], "views": q["views"]} for q in plans], "sheets": index})
    print("sheets", len(index))


def zoom_step(args):
    """Zoom a sheet position at up to native resolution (about 45 px per degree)."""
    out = Path(args.out)
    sheet_plan = json.loads((out / "plan.json").read_text())
    poses = json.loads((out / "poses.json").read_text())
    P = {p["n"]: p for p in panos(Path(args.panos))}
    S = {s["key"]: s for s in stones()}
    entry = next(s for s in sheet_plan["sheets"] if s["sheet"] == args.sheet)
    row, col = int(args.y // (TILE + LABEL)), int(args.x // TILE)
    u, v = args.x - col * TILE - (TILE - 1) / 2, args.y - row * (TILE + LABEL) - LABEL - (TILE - 1) / 2
    stone = entry["stones"][row]
    view = stone["views"][col]
    p, s = P[view["n"]], S[stone["key"]]
    pose = poses[p["id"]]
    _, heading, pitch, fov, d = aim(p, pose, s)
    f = (TILE / 2) / math.tan(math.radians(fov) / 2)
    pr = math.radians(pitch)
    y2, z2 = v * math.cos(pr) - f * math.sin(pr), v * math.sin(pr) + f * math.cos(pr)
    heading2 = heading + math.degrees(math.atan2(u, z2))
    pitch2 = math.degrees(math.atan2(-y2, math.hypot(u, z2)))
    fov2 = max(900 / 55, fov / args.factor * 900 / TILE)
    im = Image.fromarray(render(load(p["file"]), heading2, pitch2, fov2, 900, 700, pose["yaw"]))
    path = out / "zooms" / f"{stone['key'].replace(',', '_')}__p{view['n']:02d}__x{int(args.x)}y{int(args.y)}f{args.factor:g}.jpg"
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, quality=92)
    print(path, f"(stone {stone['key']}, pano {view['n']}, {d:.1f} m, {900 / fov2:.0f} px/deg; native 45)")


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1), encoding="utf-8")


# --- synthetic check -------------------------------------------------------

def test():
    """Paint pale slabs into a synthetic panorama with a known pose, then check
    projection, rendering, the pose fit and the stone plan."""
    W, H = 2048, 1024
    yaw, eye = 30.0, 2.5
    cam = (0.0, 0.0)
    slabs = [{"key": f"{i},0", "x": 9 * math.sin(math.radians(b)) * k, "y": 9 * math.cos(math.radians(b)) * k,
              "len": 2.4, "wid": 1.2, "angle": 0.0, "form": {}}
             for i, (b, k) in enumerate([(0, .9), (60, 1.4), (130, .8), (200, 1.6), (280, 1.1), (320, 2.2)])]
    img = np.zeros((H, W, 3), np.uint8)
    img[:] = (70, 120, 50)  # grass
    for slab in slabs:
        for a in np.linspace(-1.2, 1.2, 60):
            for b in np.linspace(-0.6, 0.6, 30):
                x, y = slab["x"] + a, slab["y"] + b
                az = math.degrees(math.atan2(x - cam[0], y - cam[1]))
                el = math.degrees(math.atan2(0.25 - eye, math.hypot(x - cam[0], y - cam[1])))
                u = int((((az - yaw) / 360 + 0.5) % 1) * W)
                v = int((0.5 - el / 180) * H)
                img[v - 1:v + 2, u - 1:u + 2] = (235, 235, 230)
    slab = slabs[0]
    pitch = math.degrees(math.atan2(0.25 - eye, slab["y"]))
    # A slab centre projects to the centre of a view aimed at it, and renders pale there.
    r = project(slab["x"], slab["y"], cam, 0.0, pitch, 30, 300, 300, eye, 0.25)
    assert abs(r[0] - 149.5) < 0.5 and abs(r[1] - 149.5) < 0.5, r
    assert render(img, 0.0, pitch, 30, 300, 300, yaw)[150, 150].mean() > 200
    assert render(img, 0.0, pitch, 30, 300, 300, yaw + 40)[150, 150].mean() < 120
    # Starting four degrees off, the fit lands every sample on pale stone. Inner
    # samples leave a plateau about as wide as their spread, so it is checked
    # to 2 degrees; overlays confirm the rest.
    p = {"x": 0.0, "y": 0.0, "n": 1}
    pts = samples(p, slabs)
    fit = fit_pose(paleness(img), p, pts, yaw + 4)
    assert abs((fit["yaw"] - yaw + 180) % 360 - 180) <= 2 and max(abs(fit["dx"]), abs(fit["dy"])) < .5, fit
    assert landing(paleness(img), p, pts, fit["dx"], fit["dy"], fit["yaw"], fit["eye"]) > 200
    assert accept(fit, yaw) and not accept(dict(fit, eye=3.4), yaw) and not accept(fit, yaw + 6)
    plans = plan([{"id": "a", "n": 1, "x": -8.0, "y": 8.0}, {"id": "b", "n": 2, "x": 9.0, "y": 8.0},
                  {"id": "c", "n": 3, "x": 0.0, "y": -40.0}], {"a": {}, "b": {}, "c": {}}, [dict(slab, y=8.0)])
    assert [v["n"] for v in plans[0]["views"]] == [1, 2], plans
    print("headstone review: synthetic check passed")


def main(argv):
    if "--test" in argv:
        return test()
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--panos", default=str(PANOS))
    parser.add_argument("--archive", default=str(ARCHIVE))
    parser.add_argument("--out", default=str(OUT))
    sub = parser.add_subparsers(dest="step", required=True)
    sub.add_parser("yaw")
    sub.add_parser("poses")
    sub.add_parser("tiles")
    o = sub.add_parser("overlay")
    o.add_argument("n", type=int)
    o.add_argument("heading", type=float)
    o.add_argument("--yaw", type=float)
    z = sub.add_parser("zoom")
    z.add_argument("sheet")
    z.add_argument("x", type=float)
    z.add_argument("y", type=float)
    z.add_argument("factor", type=float, nargs="?", default=3.0)
    args = parser.parse_args(argv)
    {"yaw": yaw_step, "poses": poses_step, "tiles": tiles_step, "overlay": overlay_step, "zoom": zoom_step}[args.step](args)


if __name__ == "__main__":
    main(sys.argv[1:])
