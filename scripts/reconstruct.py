"""Compare anonymous historical row counts with candidate marker alignments, offline."""
import csv
import json
import math
from collections import Counter
from itertools import permutations
from pathlib import Path
from statistics import median

if __package__:
    from .survey_geometry import lonlat
else:
    from survey_geometry import lonlat

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review" / "reconstruction"


def read_rows(lines):
    by_section = {}
    for item in lines:
        rows = by_section.setdefault(item["section"], [])
        if int(item["survey_row"]) != len(rows) + 1 or int(item["entries"]) < 1:
            raise ValueError("Check survey row numbers and ordering")
        rows.append(int(item["entries"]))
    return by_section


def observe(grid, stones, radius=1.5):
    """Match each visible centre at most once. Keep the y ordinates, not identities."""
    samples = {name: [[] for _ in xs] for name, (_, _, xs) in grid.items()}
    for px, py, *_ in stones:
        x, y = 18 + px / 8, 972 - py / 8
        choices = [(abs(x - ax), name, i) for name, (s, n, xs) in grid.items()
                   if s <= y <= n and min(xs)-radius <= x <= max(xs)+radius
                   for i, ax in enumerate(xs)]
        if choices:
            dist, name, i = min(choices)
            if dist <= radius:
                samples[name][i].append(y)
    return {name: [sorted(a, reverse=True) for a in rows] for name, rows in samples.items()}


def cost(entries, counts, *, omit=None, shape=1, capacity=1, scale=1.5):
    """Lower is closer. No learned probabilities. Missing axes cannot absorb extra rows."""
    gaps = abs(len(entries) - len(counts))
    pairs = [(a, b) for i, (a, b) in enumerate(zip(entries, counts), 1) if i != omit]
    if not pairs:
        raise ValueError("No comparable rows")
    # Smooth low counts, then separate overall density from relative changes by row.
    diff = [math.log((a + 3) / (scale * b + 3)) for a, b in pairs]
    center = median(diff)
    variation = sum(abs(v - center) for v in diff) / len(diff)
    return (3 * max(0, len(entries) - len(counts)) + .09 * gaps
            + capacity * abs(center) + shape * variation)


def rank(survey, samples, omit=None, **options):
    keys = sorted(survey)
    names = list(samples)
    if len(keys) != len(names):
        raise ValueError("Provide one region per ground section")
    losses = [[cost(survey[k], list(map(len, samples[name])),
                    omit=(omit or {}).get(k), **options)
               for name in names] for k in keys]
    result = []
    for order in permutations(range(len(names))):
        score = sum(losses[i][j] for i, j in enumerate(order))
        result.append((score, tuple(names[j] for j in order)))
    return sorted(result)


def band(position, size, south, north, samples, reverse=False):
    """Interior search interval from two spacing assumptions and a rank perturbation."""
    if not 1 <= position <= size or south >= north:
        raise ValueError("Check ordinal or extent")
    if reverse:
        position = size + 1 - position

    def estimates(k):
        q = (k - .5) / size
        linear = north - (north - south) * q
        if not samples:
            return [linear]
        j = min(len(samples)-1, max(0, q * len(samples) - .5))
        lo = math.floor(j)
        y = samples[lo] + (j - lo) * (samples[math.ceil(j)] - samples[lo])
        return [linear, y]

    # Stress test two entries each way. Pad by 2 m for end and centre placement.
    all_y = estimates(max(1, position - 2)) + estimates(min(size, position + 2))
    return dict(models=estimates(position), low=max(south, min(all_y)-2),
                high=min(north, max(all_y)+2))


def paired(order):
    """Treat consecutive eastern letters as pairs. Pair order and direction may vary."""
    pairs = [{"north near", "north across"}, {"middle near", "middle across"},
             {"south near", "south across"}, {"far north", "far south"}]
    return all(set(order[i:i+2]) in pairs for i in range(0, 8, 2))


def spacing_penalty(survey, grid, order):
    # Regularize extreme section densities. 0.7 is a scale assumption, not a local standard.
    density = [sum(survey[s]) / len(survey[s]) / (grid[b][1] - grid[b][0])
               for s, b in zip(sorted(survey), order)]
    return sum(math.log(d / .7) ** 2 for d in density)


def compare(grid, samples, survey, side):
    ranked = rank(survey, samples)
    keys = sorted(survey)
    raw = ranked[0]
    adjusted = min((score + spacing_penalty(survey, grid, p), p) for score, p in ranked)
    preferred = min((round(score + spacing_penalty(survey, grid, p), 10), p)
                    for score, p in ranked if side == "west" or paired(p))
    result = {k: dict(zip(keys, v[1])) for k, v in
              [('paired', preferred), ('length', adjusted), ('counts', raw)]}
    runners = {}
    for i, key in enumerate(keys):
        first = preferred[1][i]
        runner = min((score + spacing_penalty(survey, grid, p), p[i]) for score, p in ranked
                     if p[i] != first and (side == "west" or paired(p)))
        runners[key] = dict(alternate=runner[1], extra_loss=round(runner[0] - preferred[0], 4))
    return result, runners, len(ranked)


def sensitivity(grid, survey, stones):
    results = []
    orders = [p for p in permutations(grid) if paired(p)]
    for radius in (1, 1.25, 1.5, 1.75):
        observed = observe(grid, stones, radius)
        for scale in (1.2, 1.5, 1.8):
            losses = {(s, b): cost(survey[s], list(map(len, observed[b])), scale=scale)
                      for s in survey for b in grid}
            for weight in (0, 1):
                def loss(order):
                    return (sum(losses[s, b] for s, b in zip(sorted(survey), order))
                            + weight * spacing_penalty(survey, grid, order))
                order = min(orders, key=lambda p: (round(loss(p), 10), p))
                results.append(dict(radius_m=radius, scale=scale, length_weight=weight,
                                    **dict(zip(sorted(survey), order))))
    return results


def stress_tests(grid, survey, stones):
    """Keep the geometry and pairing fixed. Suppress matching evidence one section at a time."""
    observed = observe(grid, stones)
    keys = sorted(survey)
    orders = [p for p in permutations(grid) if paired(p)]
    results = []
    for mode in ['baseline', 'reverse axes', 'omit row 1', 'omit row 3',
                 *['omit section ' + k for k in keys]]:
        scores = {}
        for k in keys:
            for name, (s, n, _) in grid.items():
                counts = list(map(len, observed[name]))
                if mode == 'reverse axes':
                    counts.reverse()
                error = cost(survey[k], counts, omit={'omit row 1': 1, 'omit row 3': 3}.get(mode))
                error += spacing_penalty({k: survey[k]}, grid, [name])
                scores[k, name] = 0 if mode == 'omit section ' + k else error
        winner = min(orders, key=lambda p: (round(sum(scores[k, v] for k, v in zip(keys, p)), 10), p))
        results.append(dict(test=mode, **dict(zip(keys, winner))))
    return results


def table(path, rows):
    with path.open('w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def reconstruct(grid, survey, stones):
    info = dict(regions={}, layouts={}, rows=survey, runners={}, tested={})
    for side in ('west', 'east'):
        chosen = {k: v for k, v in survey.items() if (k < 'I') == (side == 'west')}
        regions = grid[side]
        samples = observe(regions, stones)
        plans, runners, n = compare(regions, samples, chosen, side)
        info['tested'][side] = n
        info['runners'].update(runners)
        for key, plan in plans.items():
            info['layouts'].setdefault(key, {}).update(plan)
        for name, (south, north, axes) in regions.items():
            info['regions'][name] = dict(s=south, n=north, axes=axes, sample=samples[name])
    eastern = {k: v for k, v in survey.items() if k >= 'I'}
    trials = sensitivity(grid['east'], eastern, stones)
    info['layouts']['swap'] = swap = info['layouts']['paired'].copy()
    swap['K'], swap['L'] = swap['L'], swap['K']
    return info, trials, stress_tests(grid['east'], eastern, stones)


def coordinates(info):
    features, rows = [], []
    for model, plan in info['layouts'].items():
        for label, block in plan.items():
            region = info['regions'][block]
            south, north = region['s'], region['n']
            for i, total in enumerate(info['rows'][label]):
                x = region['axes'][i]
                count = len(region['sample'][i])
                attrs = dict(model=model, section=label, row=i+1, region=block,
                             entries=total, scene_centres=count, east_m=x, south_m=south,
                             north_m=north, status='hypothesis only')
                ends = [lonlat(x, south), lonlat(x, north)]
                rows.append(dict(**attrs, longitude=ends[0][0], south_lat=ends[0][1],
                                 north_lat=ends[1][1]))
                if model == 'paired':
                    features.append(dict(type='Feature', properties=attrs,
                                         geometry=dict(type='LineString', coordinates=ends)))
    return rows, features


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--focus', nargs=3, metavar=('SECTION', 'ROW', 'ORDINAL'), required=True)
    label, number, entry = parser.parse_args().focus
    label, number, entry = label.upper(), int(number), int(entry)
    with (OUT.parent / 'survey_rows.csv').open(encoding='utf-8') as f:
        survey = read_rows(csv.DictReader(f))
    if sorted(survey) != list('ABCDIJKLMNOP') or not 1 <= number <= len(survey.get(label, [])):
        parser.error('Expected 12 ground sections and a valid numbered row')
    size = survey[label][number-1]
    if not 1 <= entry <= size:
        parser.error('Ordinal outside the row')
    grid = json.loads((ROOT / 'world/holy-rosary-survey-grid.json').read_text())
    scene = json.loads((ROOT / 'world/holy-rosary-scene.json').read_text())
    info, trials, stress = reconstruct(grid, survey, scene['stones'])
    rows, features = coordinates(info)
    info['focus'] = [label, number, entry]
    info['stability'] = {k: Counter(t[k] for t in trials) for k in survey if k >= 'I'}
    focus = []
    for model, plan in info['layouts'].items():
        block = plan[label]
        reg = info['regions'][block]
        x = reg['axes'][number-1]
        for reverse in [False, True]:
            zone = band(entry, size, reg['s'], reg['n'], reg['sample'][number-1],
                        reverse != (label < 'I'))
            y = median(zone['models'])
            lng, lat = lonlat(x, y)
            focus.append(dict(layout=model, direction='reversed' if reverse else 'from left',
                              region=block, east_m=x, north_m=round(y, 2),
                              low_m=round(zone['low'], 2), high_m=round(zone['high'], 2),
                              latitude=round(lat, 5), longitude=round(lng, 5),
                              meaning='search area centre only'))
    template = Path(__file__).with_name('survey-study.html').read_text(encoding='utf-8')
    OUT.mkdir(exist_ok=True)
    table(OUT / 'rows.csv', rows)
    table(OUT / 'sections.csv', [
        dict(section=k, rows=len(survey[k]), entries=sum(survey[k]),
             **{model: plan[k] for model, plan in info['layouts'].items()},
             **info['runners'][k]) for k in sorted(survey)])
    table(OUT / 'sensitivity.csv', trials)
    table(OUT / 'stress.csv', stress)
    table(OUT / 'search.csv', focus)
    geo = dict(type='FeatureCollection', name='Survey hypotheses only',
               attribution='OpenStreetMap contributors, Overture Maps Foundation, ODbL',
               features=features)
    (OUT / 'rows.geojson').write_text(json.dumps(geo), encoding='utf-8')
    (OUT / 'index.html').write_text(template.replace('__STUDY__', json.dumps(info)),
                                     encoding='utf-8')
    print(len(features), 'candidate row axes.', len(trials), 'sensitivity runs.')


if __name__ == '__main__':
    main()
