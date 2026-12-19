import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from pipeline.references import AERIAL, LIBRARY, STREET, LibraryError, build, rank_views, read, sha


def fixture(root):
    def save(path, data):
        file = root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(data, bytes):
            file.write_bytes(data)
        else:
            file.write_text(json.dumps(data), encoding="utf-8")
        return file.read_bytes()

    b = {"id": "12345678-0000-0000-0000-000000000001", "center": [0, 20],
         "footprint": [[-5, 15], [5, 15], [5, 25], [-5, 25]]}
    other = {"id": "aaaaffff-0000-0000-0000-000000000002", "center": [-80, 20],
             "footprint": [[-85, 15], [-75, 15], [-75, 25], [-85, 25]]}
    road = {"id": "r", "name": "Example </script> Street", "points": [[-100, 0], [100, 0]], "width_m": 7}
    meta = {"units": "meters", "axes": {"x": "east", "y": "north"}, "overture_release": "v1"}
    base = {"origin": {"lat": 0, "lon": 0}, "meta": meta, "buildings": [b]}
    original = save("kaplan-2km.json", base)
    west = save("world/kaplan-west.json", {"buildings": [other]})
    placement = save("world/generated/placement.json", {
        "buildings": [b, other], "roads": [road],
        "bounds_m": {"min_x": -100, "min_y": -50, "max_x": 100, "max_y": 80}})
    save("world/generated/summary.json", {"combined_sha256": sha(original + west)})
    photo = b"\xff\xd8test\xff\xd9"
    image = "images/" + b["id"] + ".jpg"
    save(AERIAL / image, photo)
    save(AERIAL / "buildings.json", {**base, "buildings": [{
        **b, "aerial_image": image, "road_facing": {"nearest_road_id": "r"},
        "aerial": {"source": "synthetic", "crop_bounds_m": [-25, -5, 25, 45], "size_px": [512, 512],
                   "crop_side_m": 50, "meters_per_pixel": 50 / 512, "orientation": "north up"}}]})
    point = {"roadId": "r", "lat": 1, "lng": 1}
    save(STREET / "plan.json", {"month": "2026-12", "hash": sha(placement), "points": [point]})
    save(STREET / "status.json", {"finished": True, "saved": 2})
    save(STREET / "verification.json", {"verified": 2, "imageBytes": len(photo) * 2})
    for heading in (358, 180):
        key = f"k00000-h{heading}"
        save(STREET / f"images/{key}.jpg", photo)
        save(STREET / f"images/{key}.json", {
            "id": key, "status": "saved", "image": key + ".jpg", "sha256": hashlib.sha256(photo).hexdigest(),
            "point": point, "request": {"id": key, "pano": "A", "heading": heading, "fov": 100, "pitch": 0},
            "metadata": {"pano_id": "A", "location": {"lat": 0, "lng": 0}, "date": "2025-01", "status": "OK"}})


class LibraryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        fixture(self.root)
        self.out = self.root / LIBRARY

    def test_alignment_and_portable_files(self):
        counts = build(self.root)
        self.assertEqual((counts["buildings"], counts["without_aerial"], counts["unlinked_photos"]), (2, 1, 1))
        first, second = read(self.out / "catalog/buildings.json")
        self.assertEqual(first["aerial"]["footprint_px"][0], [204.8, 307.2])
        self.assertEqual(first["possible_views"], [{"view": "k00000-h358", "distance_m": 20, "offset_deg": 2}])
        self.assertIsNone(second["aerial"])
        self.assertEqual(second["possible_views"], [])
        self.assertNotIn("Example </script>", (self.out / "index.html").read_text(encoding="utf-8"))
        self.assertEqual((self.out / "street/2026-12/k000/k00000-h358.json").read_bytes(),
                         (self.root / STREET / "images/k00000-h358.json").read_bytes())
        work = self.out / "work"
        work.mkdir()
        (work / "notes").write_text("keep")
        self.assertEqual(build(self.root)["files_written"], 0)
        self.assertEqual(build(self.root, check=True)["files_written"], 0)
        self.assertEqual((work / "notes").read_text(), "keep")
        target = self.out / first["aerial"]["image"]
        target.unlink()
        with self.assertRaisesRegex(LibraryError, "out of date"):
            build(self.root, check=True)
        self.assertFalse(target.exists())
        self.assertEqual(build(self.root)["files_written"], 1)
        target.write_bytes(b"my edits")
        with self.assertRaisesRegex(LibraryError, "local edits"):
            build(self.root)
        self.assertEqual(target.read_bytes(), b"my edits")

    def test_rejects_misalignment_and_bad_pairs_before_writing(self):
        source = self.root / AERIAL / "buildings.json"
        data = read(source)
        data["buildings"][0]["center"][0] += 1
        source.write_text(json.dumps(data))
        with self.assertRaisesRegex(LibraryError, "geometry"):
            build(self.root)
        fixture(self.root)
        (self.root / STREET / "images/k00000-h358.jpg").write_bytes(b"\xff\xd8oops\xff\xd9")
        with self.assertRaisesRegex(LibraryError, "checksum"):
            build(self.root)
        self.assertFalse(self.out.exists())

    def test_blocked_and_distinct_views(self):
        buildings = [{"id": str(x), "center": [x, 0],
                      "footprint": [[x-2, -2], [x+2, -2], [x+2, 2], [x-2, 2]]} for x in (10, 30)]
        views = [{"id": key, "camera_m": xy, "heading": heading, "fov": 100} for key, xy, heading in [
            ("k00001-h090", [0, 0], 90), ("k00001-h100", [0, 0], 100),
            ("k00002-h135", [0, 20], 135), ("k00003-h090", [-90, 0], 90)]]
        rank_views(buildings, views)
        self.assertEqual([v["view"] for v in buildings[0]["possible_views"]],
                         ["k00001-h090", "k00002-h135", "k00001-h100"])
        self.assertEqual([v["view"] for v in buildings[1]["possible_views"]], ["k00002-h135"])
