import unittest
from scripts.reconstruct import band, observe, rank, read_rows


class ReconstructionTests(unittest.TestCase):
    def test_compare(self):
        rows = read_rows([dict(section=s, survey_row=j, entries=n)
                          for s, seq in [('Y',[9,9,3]),('Z',[9,3,9])]
                          for j,n in enumerate(seq,1)])
        samples = {'one': [[0]*6,[0]*2,[0]*6], 'two': [[0]*6,[0]*6,[0]*2]}
        order = rank(rows, samples)
        self.assertEqual(order[0][1], ('two','one'))
        self.assertLess(order[0][0], order[1][0])

    def test_sampling(self):
        grid = {'one': (800,810,[20,22])}
        data = observe(grid, [(22,1320),(16,1312),(40,1200)])
        self.assertEqual(data, {'one': [[808,807],[]]})

    def test_order(self):
        self.assertLess(band(9,10,0,20,[19,10,4])['high'], 12)
        self.assertGreater(band(9,10,0,20,[19,10,4],True)['low'], 8)
        self.assertEqual(band(1,1,1,2,[])['models'], [1.5])
        with self.assertRaises(ValueError):
            band(0,4,0,2,[])

    def test_synthetic_layout(self):
        import json
        from scripts.reconstruct import ROOT, reconstruct, coordinates
        grid = json.loads((ROOT / "world/holy-rosary-survey-grid.json").read_text())
        sections = {}
        stones = []
        for side, letters in [('west', 'ABCD'), ('east', 'IJKLMNOP')]:
            for key, (s, n, axes) in zip(letters, grid[side].values()):
                sections[key] = [round(.7 * (n - s))] * len(axes)
                for x in axes:
                    stones.extend([(8*(x-18), 8*(972-y)) for y in range(s+1, n, 2)])
        info, trials, stress = reconstruct(grid, sections, stones)
        self.assertEqual(info['tested'], {'west': 24, 'east': 40320})
        self.assertEqual(len(trials), 24)
        self.assertEqual(len(stress), 12)
        self.assertEqual(stress[0]['K'], info['layouts']['paired']['K'])
        rows, geo = coordinates(info)
        self.assertEqual(len(geo), sum(map(len, sections.values())))
        self.assertEqual(len(rows), len(geo)*4)
        self.assertTrue(all(x['south_lat'] < x['north_lat'] for x in rows))
