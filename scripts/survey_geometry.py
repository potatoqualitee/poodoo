"""Private survey indexes and anonymous map geometry, kept independent."""
import csv
import json
from statistics import median
from pathlib import Path

WORLD = Path(__file__).resolve().parents[1] / "world"


def lonlat(x, y):
    return [round(-92.286015 + x / 96482.85, 7), round(30.003188 + y / 110852.73, 7)]


def index_survey(db):
    db.executescript("""
        CREATE VIEW survey_order AS
        SELECT section, row_number, id AS line_id, reported,
               row_number() OVER (PARTITION BY section,row_number ORDER BY CAST(id AS INTEGER))
                   AS transcript_position,
               count(*) OVER (PARTITION BY section,row_number) AS group_size
        FROM entries WHERE source='survey';
        CREATE VIEW survey_sections AS
        SELECT section, CASE WHEN section<'I' THEN 'west' ELSE 'east' END AS irving_side,
               CASE WHEN section BETWEEN 'E' AND 'H' THEN 'mausoleum' ELSE 'ground' END AS kind,
               count(DISTINCT row_number) AS numbered_rows, count(*) AS entries,
               sum(reported) AS reported_burials
        FROM survey_order GROUP BY section;
        CREATE VIEW survey_rows AS
        SELECT section, CAST(row_number AS INTEGER) AS survey_row, count(*) AS entries,
               sum(reported) AS reported_burials, min(CAST(line_id AS INTEGER)) AS first_line,
               max(CAST(line_id AS INTEGER)) AS last_line
        FROM survey_order WHERE row_number IS NOT NULL GROUP BY section,row_number;
    """)


def alignments(points):
    """Find narrow north-south runs without crossing large gaps."""
    groups = []
    for x, y in sorted(points):
        if not groups or x - groups[-1][0][0] > 1.5:
            groups.append([])
        groups[-1].append((x, y))
    for group in groups:
        runs = []
        for x, y in sorted(group, key=lambda p: p[1]):
            if not runs or y - runs[-1][-1][1] > 5:
                runs.append([])
            runs[-1].append((x, y))
        for run in runs:
            if len(run) >= 5 and run[-1][1] - run[0][1] >= 8:
                yield median(x for x, y in run), run[0][1], run[-1][1], len(run)


def map_features(detail, stones):
    for i, (w, s, e, n) in enumerate(detail["blocks"] + detail["sparse"], 1):
        ring = [lonlat(x, y) for x, y in [(w,s), (e,s), (e,n), (w,n), (w,s)]]
        yield dict(type="Feature", geometry=dict(type="Polygon", coordinates=[ring]),
                   properties=dict(block=i, kind="visual extent", bounds_m=[w,s,e,n]))
        points = [(18 + px / 8, 972 - py / 8) for px, py, *_ in stones
                  if w <= 18 + px / 8 < e and s <= 972 - py / 8 < n]
        for j, (x, low, high, count) in enumerate(alignments(points), 1):
            yield dict(type="Feature", geometry=dict(type="LineString",
                       coordinates=[lonlat(x, low), lonlat(x, high)]),
                       properties=dict(block=i, run=j, kind="possible row segment",
                                       east_m=x, south_m=low, north_m=high, centers=count))
    for i, (px, py, *_) in enumerate(stones, 1):
        x, y = 18 + px / 8, 972 - py / 8
        yield dict(type="Feature", geometry=dict(type="Point", coordinates=lonlat(x, y)),
                   properties=dict(scene_index=i, east_m=x, north_m=y, kind="estimated stone"))


def export(db, folder):
    for view, order in [("survey_sections", "section"), ("survey_rows", "section,survey_row"),
                        ("survey_order", "CAST(line_id AS INTEGER)")]:
        rows = db.execute(f"SELECT * FROM {view} ORDER BY {order}")
        with (folder / (view + ".csv")).open("w", newline="", encoding="utf8") as file:
            writer = csv.writer(file)
            writer.writerow([col[0] for col in rows.description])
            writer.writerows(rows)
    detail = json.loads((WORLD / "holy-rosary-detail.json").read_text())
    scene = json.loads((WORLD / "holy-rosary-scene.json").read_text())
    features = list(map_features(detail, scene["stones"]))
    geo = dict(type="FeatureCollection", features=features,
               name="Estimated scene geometry only - no identified plots",
               attribution="OpenStreetMap contributors, Overture Maps Foundation, ODbL")
    (folder / "anonymous-scene.geojson").write_text(json.dumps(geo), encoding="utf8")
