"""Compile the Holy Rosary map into deterministic two-metre tiles."""
import json
import math
from itertools import pairwise

from pipeline.map import ROOT, load_town, write_json
from pipeline.site import inside

CELL = 2
OUTPUT = ROOT / 'world/generated/holy-rosary-tiles.json'
OVERLAY = ROOT / 'world/holy-rosary-h1.json'


def compile_tiles(data, overlay):
    site = next(a for a in data['land_use'] if a['id'] == overlay['site_id'])
    if site['geometry_type'] != 'polygon' or len(site['coordinates']) != 1:
        raise ValueError('Expected one site polygon without holes')
    ring = site['coordinates'][0]
    west = math.floor(min(p[0] for p in ring) / CELL) * CELL
    north = math.ceil(max(p[1] for p in ring) / CELL) * CELL
    width = math.ceil((max(p[0] for p in ring) - west) / CELL) + 1
    height = math.ceil((north - min(p[1] for p in ring)) / CELL) + 1

    def tile(p):
        return [math.floor((p[0] - west) / CELL + .5), math.floor((north - p[1]) / CELL + .5)]

    def point(x, y):
        return (west + x * CELL, north - y * CELL)

    terrain = [[1 if inside(point(x, y), ring) is not False else 0 for x in range(width)] for y in range(height)]
    paths = [[0] * width for _ in range(height)]
    obstacles = [[0] * width for _ in range(height)]
    ids = {lane['id'] for lane in overlay['lanes']}
    roads = {road['id']: road for road in data['roads'] if road['id'] in ids}
    if set(roads) != ids:
        raise ValueError('Missing lane')
    lane_cells = {}
    for id in sorted(ids):
        road = roads[id]
        cells = set()
        for a, b in pairwise(road['points']):
            # Sampling at less than half a tile keeps diagonal neighbours connected.
            steps = max(1, math.ceil(math.dist(a, b) / (CELL / 4)))
            previous = None
            for i in range(steps + 1):
                p = [a[j] + (b[j] - a[j]) * i / steps for j in (0, 1)]
                x, y = tile(p)
                if previous and x != previous[0] and y != previous[1]:
                    bx, by = x, previous[1]
                    if 0 <= bx < width and 0 <= by < height and terrain[by][bx]:
                        cells.add((bx, by))
                        paths[by][bx] = 1
                previous = (x, y)
                if 0 <= x < width and 0 <= y < height and terrain[y][x]:
                    cells.add((x, y))
                    paths[y][x] = 1
        lane_cells[id] = cells
    junctions = []
    for junction in overlay['junctions']:
        xy = tile(junction['coordinates'])
        if any(tuple(xy) not in lane_cells[id] for id in junction['lane_ids']):
            raise ValueError('Rounded junction does not connect its lanes')
        junctions.append({'tile': xy, 'lane_ids': junction['lane_ids']})
    for building in data['buildings']:
        ring_b = building['footprint']
        minx, maxx = min(p[0] for p in ring_b), max(p[0] for p in ring_b)
        miny, maxy = min(p[1] for p in ring_b), max(p[1] for p in ring_b)
        x0, y0 = tile((minx, maxy))
        x1, y1 = tile((maxx, miny))
        for y in range(max(0, y0 - 1), min(height, y1 + 2)):
            for x in range(max(0, x0 - 1), min(width, x1 + 2)):
                if terrain[y][x] and inside(point(x, y), ring_b) is not False:
                    obstacles[y][x] = 1
    spawn = tile(overlay['entrance']['spawn'])
    if not terrain[spawn[1]][spawn[0]] or obstacles[spawn[1]][spawn[0]] or not paths[spawn[1]][spawn[0]]:
        raise ValueError('Provisional spawn is not clear on a lane')
    return {'version': 1, 'cell_metres': CELL, 'origin_northwest_m': [west, north],
            'width': width, 'height': height, 'terrain': terrain, 'paths': paths,
            'obstacles': obstacles, 'spawn': spawn, 'spawn_status': 'provisional',
            'junctions': junctions}


def main():
    data, _ = load_town()
    result = compile_tiles(data, json.loads(OVERLAY.read_text(encoding='utf-8')))
    write_json(OUTPUT, result)
    print(f"Holy Rosary: {result['width']} x {result['height']} tiles; {CELL} m per tile")


if __name__ == '__main__':
    main()
