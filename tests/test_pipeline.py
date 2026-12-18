import json
import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from pipeline.inbox import scan
from pipeline.junctions import check_junctions, find_junctions
from pipeline.map import SOURCE, build_map, load_town
from pipeline.site import inside, inspect_site


class MapTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(SOURCE.read_bytes())

    def test_extract_is_north_up_and_repeatable(self):
        view = build_map(self.data)
        self.assertEqual(view, build_map(self.data))
        self.assertEqual((view["width"], view["height"]), (2000, 2000))
        self.assertEqual(len(view["roads"]), 656)
        self.assertEqual(len(view["buildings"]), 2000)
        self.assertEqual(view["roads"][0]["points"][0], [380.33, 341.96])
        self.assertNotIn("places", view)
        self.assertTrue(all(1000 < x < 1400 and 0 < y < 300 for x, y in view["cemetery"]))

    def test_rejects_bad_axis_or_counts(self):
        self.data["meta"]["axes"]["y"] = "south"
        with self.assertRaisesRegex(ValueError, "north"):
            build_map(self.data)
        self.data["meta"]["axes"]["y"] = "north"
        self.data["roads"].pop()
        with self.assertRaisesRegex(ValueError, "roads"):
            build_map(self.data)

    def test_west_extension_keeps_the_original_grid_and_joins_roads(self):
        data, _ = load_town()
        view = build_map(data)
        self.assertEqual((view["width"], view["height"]), (2800, 2000))
        self.assertEqual((len(view["roads"]), len(view["buildings"])), (739, 2267))
        self.assertEqual(view["cemetery"], [[round(x + 800, 2), y]
                                          for x, y in build_map(self.data)["cemetery"]])
        roads = {road["id"]: road["points"] for road in data["roads"]}
        crossings = [r for r in self.data["roads"] if any(x == -1000 for x, y in r["points"])]
        self.assertEqual(len(crossings), 12)
        for road in crossings:
            path = roads[road["id"]]
            self.assertLess(min(x for x, y in path), -1000)
            self.assertIn([-1000, next(y for x, y in road["points"] if x == -1000)], path)
        self.assertEqual(data["buildings"][:2000], self.data["buildings"])

    def test_missing_boundary_cannot_fall_back_to_place_pin(self):
        for area in self.data["land_use"]:
            area["name"] = None
        with self.assertRaisesRegex(ValueError, "Holy Rosary"):
            build_map(self.data)

    def test_holy_rosary_overlay_matches_the_pinned_roads_and_site(self):
        overlay = json.loads((SOURCE.parent / "world/holy-rosary-h1.json").read_bytes())
        site, = [a for a in self.data["land_use"] if a["name"] == "Holy Rosary Cemetery"]
        self.assertEqual(overlay["site_id"], site["id"])
        lanes = [r["id"] for r in self.data["roads"] if r["road_class"] == "service"
                 and any(inside(p, site["coordinates"][0]) for p in r["points"])]
        self.assertEqual(len(lanes), 3)
        self.assertCountEqual([row["id"] for row in overlay["lanes"]], lanes)
        report = find_junctions(self.data["roads"], lanes)
        check_junctions(report["junctions"], overlay["junctions"])
        self.assertEqual(overlay["road_names"], report["road_names"])
        points = [row["coordinates"] for row in report["junctions"]]
        roads = set(lanes).union(report["road_names"])
        geometry = inspect_site(self.data, site["id"], roads, points)
        for field in geometry:
            self.assertCountEqual(overlay[field], geometry[field], field)
        self.assertIn(overlay["entrance"]["spawn"], geometry["clear_junctions"])
        if overlay["entrance"]["status"] == "unknown":
            self.assertEqual(overlay["entrance"]["spawn_status"], "provisional")


class JunctionMapTests(unittest.TestCase):
    def setUp(self):
        self.roads = [
            {"id": "a", "name": None, "points": [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]},
            {"id": "b", "name": None, "points": [[0, 0], [1, 1], [1, 1]]},
            {"id": "c", "name": "Loop", "points": [[1, -1], [1, 0], [2, 1], [3, 0], [3, -1]]},
            {"id": "d", "name": "Loop", "points": [[0, 0], [1, -1]]},
            {"id": "e", "name": None, "points": [[1, 1], [2, 1]]},
            {"id": "near", "name": None, "points": [[4.01, 0], [2, 1]]},
            {"id": "cross", "name": None, "points": [[2, -1], [2, 1]]},
        ]

    def test_interior_and_repeated_contacts_keep_each_road_id_and_location(self):
        report = find_junctions(self.roads, ["b", "a"])
        self.assertEqual(report["road_names"], {"c": "Loop", "d": "Loop", "e": None})
        self.assertEqual(report["junctions"], [
            {"coordinates": [0, 0], "lane_ids": ["a", "b"], "road_ids": ["d"]},
            {"coordinates": [1, 0], "lane_ids": ["a"], "road_ids": ["c"]},
            {"coordinates": [1, 1], "lane_ids": ["b"], "road_ids": ["e"]},
            {"coordinates": [3, 0], "lane_ids": ["a"], "road_ids": ["c"]},
        ])
        self.assertEqual(report, find_junctions(self.roads[::-1], ["a", "b"]))

    def test_check_detects_omitted_external_contact_and_duplicate_points(self):
        expected = find_junctions(self.roads, ["a", "b", "d"])["junctions"]
        rows = [dict(row, note="local observation") for row in reversed(expected)]
        rows[-1]["lane_ids"] = ["b", "a", "d"]
        self.assertEqual(rows[-1].pop("road_ids"), [])
        check_junctions(expected, rows)
        with self.assertRaisesRegex(ValueError, "missing"):
            check_junctions(expected, rows[1:])
        with self.assertRaisesRegex(ValueError, "unexpected"):
            check_junctions(expected, [*rows[1:], dict(rows[0], road_ids=["d"])])
        with self.assertRaisesRegex(ValueError, "duplicate"):
            check_junctions(expected, [*rows, rows[0]])

    def test_unknown_or_repeated_lane_id_fails(self):
        for ids in [["a", "missing"], ["a", "a"]]:
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                find_junctions(self.roads, ids)

    def test_check_rejects_malformed_arrays_and_booleans(self):
        junction = {"coordinates": [1, 0], "lane_ids": ["a", "b"]}
        for invalid in [dict(junction, coordinates=[True, False]), dict(junction, lane_ids="ab")]:
            with self.subTest(row=invalid), self.assertRaises(ValueError):
                check_junctions([junction], [invalid])
        with self.assertRaises(ValueError):
            check_junctions([], {})

    def test_site_checks_both_ends_outside_touches_and_building_edges(self):
        data = {
            "land_use": [{"id": "site", "geometry_type": "polygon",
                          "coordinates": [[[0, 0], [8, 0], [8, 8], [0, 8], [0, 0]]]}],
            "roads": [
                {"id": "lane", "points": [[1, 1], [2, 2], [3, 3], [4, 4]]},
                {"id": "street", "points": [[-2, 5], [10, 5]]},
                {"id": "touch", "points": [[-1, 1], [1, -1]]},
                {"id": "unrelated", "points": [[5, -2], [5, 10]]},
            ],
            "buildings": [{"footprint": [[2, 2], [4, 2], [4, 4], [2, 4]]}],
        }
        points = [[-1, 1], [0, 1], [1, 1], [2, 2], [3, 3], [4, 4]]
        result = inspect_site(data, "site", {"lane", "street", "touch"}, points)
        self.assertEqual(result["boundary_crossings"], [
            {"road_id": "street", "coordinates": [0, 5]},
            {"road_id": "street", "coordinates": [8, 5]},
        ])
        self.assertEqual(result["boundary_review_ids"], ["touch"])
        self.assertEqual(result["clear_junctions"], [[1, 1]])
        data["land_use"][0]["coordinates"].append([[1, 1], [2, 1], [2, 2]])
        with self.assertRaisesRegex(ValueError, "polygon"):
            inspect_site(data, "site", {"lane"}, points)


class InboxTests(unittest.TestCase):
    def test_scoped_intake_preserves_other_entries_and_hashes_only_the_target(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            files = [root / "inbox" / name for name in
                     ["videos/one/a.mov", "videos/one/b.mov", "videos/one-more/c.mov", "people/d.jpg"]]
            for path in files:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(b"old")
            self.assertEqual(scan(root), (4, 4, 0))
            manifest = root / "review/inbox.json"
            previous = json.loads(manifest.read_text())
            files[0].write_bytes(b"edited")
            for path in files[1:]:
                path.unlink()
            self.assertEqual(scan(root, "inbox/videos/one/a.mov"), (1, 1, 0))
            self.assertEqual(len(json.loads(manifest.read_text())), 4)
            self.assertEqual(scan(root, "inbox/videos/one"), (1, 0, 1))
            self.assertEqual(scan(root, "inbox/videos/one"), (1, 0, 0))
            current = json.loads(manifest.read_text())
            for key in ["videos/one-more/c.mov", "people/d.jpg"]:
                self.assertEqual(current[key], previous[key])
            self.assertEqual(scan(root), (1, 0, 2))

    def test_bad_scope_cannot_widen_a_scan_or_modify_the_manifest(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "inbox/people").mkdir(parents=True)
            scan(root)
            manifest = root / "review/inbox.json"
            for scope in ["", "inbox", "inbox/people/missing", "inbox/people/..", "review", "../people"]:
                with self.subTest(scope=scope), self.assertRaises(ValueError):
                    scan(root, scope)
            self.assertEqual(json.loads(manifest.read_text()), {})

    def test_rehash_detects_edit_when_size_and_time_match(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            photo = root / "inbox/people/a.png"
            photo.parent.mkdir(parents=True)
            photo.write_bytes(b"abc")
            scan(root)
            before = photo.stat()
            photo.write_bytes(b"def")
            os.utime(photo, ns=(before.st_atime_ns, before.st_mtime_ns))
            self.assertEqual(scan(root, "inbox/people", rehash=True), (1, 1, 0))
            self.assertEqual(scan(root, "inbox/people", rehash=True), (1, 0, 0))

    def test_scoped_read_failure_leaves_the_last_good_index(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            photo = root / "inbox/people/a.png"
            photo.parent.mkdir(parents=True)
            photo.write_bytes(b"first")
            scan(root)
            manifest = root / "review/inbox.json"
            before = manifest.read_bytes()
            photo.write_bytes(b"different")
            with patch("hashlib.file_digest", side_effect=OSError), self.assertRaises(OSError):
                scan(root, "inbox/people")
            self.assertEqual(manifest.read_bytes(), before)

    def test_only_hashes_changes_and_preserves_originals(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            photo = root / "inbox/people/example.png"
            photo.parent.mkdir(parents=True)
            photo.write_bytes(b"synthetic test data")
            approved = root / "approved-assets/example.png"
            approved.parent.mkdir()
            approved.write_bytes(b"approved")
            self.assertEqual(scan(root), (1, 1, 0))
            with patch("hashlib.file_digest", side_effect=AssertionError):
                self.assertEqual(scan(root), (1, 0, 0))
            self.assertEqual(photo.read_bytes(), b"synthetic test data")
            photo.write_bytes(b"new")
            self.assertEqual(scan(root), (1, 1, 0))
            photo.unlink()
            self.assertEqual(scan(root), (0, 0, 1))
            self.assertEqual(approved.read_bytes(), b"approved")
            self.assertFalse((root / "game").exists())
