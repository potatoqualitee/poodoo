import json
import unittest
from collections import deque

from pipeline.map import load_town
from pipeline.tiles import OVERLAY, compile_tiles


class TileTests(unittest.TestCase):
    def test_repeatable_connected_junctions_and_spawn(self):
        data, _ = load_town()
        overlay = json.loads(OVERLAY.read_text(encoding='utf-8'))
        result = compile_tiles(data, overlay)
        self.assertEqual(json.dumps(result), json.dumps(compile_tiles(data, overlay)))
        paths = result['paths']
        spawn = tuple(result['spawn'])
        self.assertEqual(len(result['junctions']), len(overlay['junctions']))
        self.assertEqual(result['spawn_status'], overlay['entrance']['spawn_status'])
        self.assertEqual(result['terrain'][spawn[1]][spawn[0]], 1)
        self.assertEqual(paths[spawn[1]][spawn[0]], 1)
        self.assertEqual(result['obstacles'][spawn[1]][spawn[0]], 0)
        seen = {spawn}
        queue = deque([spawn])
        while queue:
            x, y = queue.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if (0 <= nx < result['width'] and 0 <= ny < result['height']
                        and paths[ny][nx] and not result['obstacles'][ny][nx] and (nx, ny) not in seen):
                    seen.add((nx, ny))
                    queue.append((nx, ny))
        for junction in result['junctions']:
            self.assertIn(tuple(junction['tile']), seen)
        self.assertEqual(len(seen), sum(map(sum, paths)))
