---
name: kaplan-map
description: Rebuild, diagnose or change the north-up Kaplan map, Overture geometry, west extension and Holy Rosary preview. Use kaplan-place for private street matches.
---

# Check the map in metres

Read [map notes](../../../docs/map.md) for the pinned layers, credits and gaps. For a question about coordinates or coverage, answer from the notes and current source. For a rebuild or fix, run `npm run map` at the repository root. Inspect `world/generated/summary.json` only after it succeeds.

| Symptom | Check first |
| --- | --- |
| Wrong release, hash or missing strip | Compare the pinned files and `base_sha256` in [the loader](../../../pipeline/map.py). Preserve both sources. A fresh download or a changed expected hash would hide the problem. |
| Shift, mirror or disconnected seam | Use local east/north metres in overlays. The preview alone applies `[x - min_x, max_y - y]` once. The current origin projects to `[1800,1000]`, the old west edge to screen X 800. Compare joined roads by ID across that edge. |
| Correct generated coordinates, wrong zoom or framing | Inspect [the camera and renderer](../../../game/src/atlas.ts), then the desktop and phone captures. Leave the geometry alone. |
| Cemetery looks wrong | Check the unique Holy Rosary land-use polygon and three service segments. A pin, a footprint or an apparent gap cannot locate a gate or burial. Use [$kaplan-cemetery](../kaplan-cemetery/SKILL.md) for a site-specific claim. |

Current combined baseline is 2,800 × 2,000 m, 739 roads and 2,267 buildings. The original alone is 2,000 × 2,000 m. Check [the regression tests](../../../tests/test_pipeline.py) before changing any expectation. Keep manual corrections in `world/` keyed by source feature ID. Record uncertainty and verify that a loader actually uses the correction. Never patch generated files.

## Verify and report

For **map tests only**, run `node scripts/python.mjs -m unittest discover -s tests -p test_pipeline.py -k MapTests -v`. Keep the class filter because intake tests share that file. For routine rebuilds run `npm test` or use [$kaplan-test](../kaplan-test/SKILL.md) for the full check after code changes. Confirm the preview excludes named places and private matches. Stable IDs and road names for placement belong in `world/generated/placement.json`. Preserve attribution when changing layers.

Report the affected layer, extent, counts, checks and any remaining gap. If generation failed, diagnose the first failing invariant before using existing output. To prove repeatability, compare SHA-256 before and after a second run for `game/public/generated/kaplan.json`, `game/public/generated/credits.txt`, `world/generated/summary.json` and `world/generated/placement.json`.
