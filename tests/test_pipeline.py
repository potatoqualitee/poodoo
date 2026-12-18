import json
import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from pipeline.inbox import scan
from pipeline.map import SOURCE, build_map, load_town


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
