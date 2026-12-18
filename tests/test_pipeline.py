import json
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
