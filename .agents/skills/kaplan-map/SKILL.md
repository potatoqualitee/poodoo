---
name: kaplan-map
description: Check Kaplan lane junctions, entrances, H1 overlays, the H2 walking grid and H4 movement. Rebuild or debug the north-up Overture map, Holy Rosary walking view and touch controls. Use kaplan-place for private street matches.
---

# Check the map in metres

Read [map notes](../../../docs/map.md) for the pinned layers, credits and gaps. For a question about coordinates or coverage, answer from the notes and current source. For a rebuild or fix, run `npm run map` at the repository root. Inspect `world/generated/summary.json` only after it succeeds.

## Trace lane connections

1. Select the lanes by source ID and geometry against the actual site polygon. Inspect segments that cross the boundary even when their ends lie outside. Use `road_class` from the extract. An estimated width or a nearby name cannot identify a lane.
2. Compare **every vertex** of each complete lane with all town roads, including unnamed roads. Run the [read-only junction check](../../../pipeline/junctions.py) from the root with full IDs separated by spaces. Use `node scripts/python.mjs -m pipeline.junctions ID1 ID2 --site POLYGON_ID`, replacing the placeholders with the selected lane and land-use IDs. Omit `--site POLYGON_ID` for a road-only check.
3. Keep one `junctions` entry per shared coordinate in local metres. Preserve the incident `lane_ids`, other `road_ids` and the separate `road_names` lookup. A point may join several lanes and another road. Two contacts with the same street at different coordinates both matter. Record lanes without contacts too.
4. For a local overlay, save the observations under `world/`. Replace `--site POLYGON_ID` with `--check world/your-overlay.json` to check the junction coordinates and incident IDs. Separately verify lane selection, labels, spawn and evidence. A planning overlay can remain outside the game until a later task consumes it.

The check uses exact source vertices. Keep near misses and geometric crossings without a shared vertex separate. Flag ambiguous connections for review before snapping or rounding.

## Follow an approach to a site

For entrance work use the [site results](../../../pipeline/site.py) from `--site`. Keep calculated `boundary_crossings` separate from `junctions`. These are intersections of the selected lanes or contacting roads with the polygon edges, rounded to 0.01 m. Inspect any `boundary_review_ids` for touches at a corner or along an edge. A `clear_junctions` point is strictly inside the site and outside all mapped building footprints. It still needs a walking and collision check when movement exists.

Compare nearby street names with the location references. If the names differ, trace adjoining segments by their shared points and note any change of name. A continuous road in the extract can explain an apparent discrepancy. It cannot date a renaming or establish a gate. For a cemetery follow [the evidence checks](../kaplan-cemetery/SKILL.md#check-an-entrance-or-spawn).

## Compile a walking grid

For tile work, follow the [walking grid notes](../../../docs/map.md#holy-rosary-walking-grid). After inspecting the source and overlay, run `npm run tiles` and examine `world/generated/holy-rosary-tiles.json`. If the compiler needs changes, implement them and regenerate. A successful map preview only checks the earlier geometry stage.

Compare two builds byte for byte. Check the spawn against the overlay, terrain, path and obstacle layers. Traverse open path cells from spawn using only shared edges and compare the reached junctions with the original overlay. Repair any missing connections and repeat the check. A provisional spawn suffices for testing the grid. Physical access remains a separate question.

## Diagnose the preview

For walking changes, trace the [camera and controls](../../../game/src/walk.ts) and [footprint checks](../../../game/src/collision.ts) back to the grid. Check the visitor against a blocked edge and a building, then walk back to the provisional start. If the scene or controls are clipped, follow [the first-screen checks](../kaplan-test/SKILL.md#check-the-walking-view) and adjust the layout without changing world coordinates. Reopen both maps afterward.

| Symptom | Check first |
| --- | --- |
| Wrong release, hash or missing strip | Compare the pinned files and `base_sha256` in [the loader](../../../pipeline/map.py). Preserve both sources. A fresh download or a changed expected hash would hide the problem. |
| Shift, mirror or disconnected seam | Use local east/north metres in overlays. The preview alone applies `[x - min_x, max_y - y]` once. The current origin projects to `[1800,1000]`, the old west edge to screen X 800. Compare joined roads by ID across that edge. |
| Correct generated coordinates, wrong zoom or framing | Inspect [the camera and renderer](../../../game/src/atlas.ts), then the desktop and phone captures. Leave the geometry alone. |
| Cemetery looks wrong | Check the unique Holy Rosary land-use polygon and three service segments. A pin, a footprint or an apparent gap cannot locate a gate or burial. Use [$kaplan-cemetery](../kaplan-cemetery/SKILL.md) for a site-specific claim. |

Current combined baseline is 2,800 × 2,000 m, 739 roads and 2,267 buildings. The original alone is 2,000 × 2,000 m. Check [the regression tests](../../../tests/test_pipeline.py) before changing any expectation. Keep manual corrections in `world/` keyed by source feature ID. Record uncertainty and verify the loader when changing the preview. Never patch generated files.

## Verify and report

For **map tests only**, run `node scripts/python.mjs -m unittest discover -s tests -p test_pipeline.py -k MapTests -v`. Keep the class filter because intake tests share that file. For routine rebuilds run `npm test` or use [$kaplan-test](../kaplan-test/SKILL.md) for the full check after code changes. Confirm the preview excludes named places and private matches. Stable IDs and road names for placement belong in `world/generated/placement.json`. Preserve attribution when changing layers.

Report the affected layer, extent, counts, checks and any remaining gap. If generation failed, diagnose the first failing invariant before using existing output. To prove repeatability, compare SHA-256 before and after a second run for `game/public/generated/kaplan.json`, `game/public/generated/credits.txt`, `world/generated/summary.json` and `world/generated/placement.json`.
