---
name: kaplan-place
description: Align an existing private street study with Kaplan roads and building footprints, check saved placements or build a local north-up overlay. Does not advance media or publish a map.
---

# Place a street study

Start with the specified study under `review/`. If given a media path, use `node .agents/skills/kaplan-street/scripts/street.mjs "videos/" --status` from the repository root with that exact input. This lookup never starts a study. If no checkpoint exists, look for a study directory supplied in the conversation or request the missing reference. Leave media and cursors alone.

Read [map notes](../../../docs/map.md), the study's recipes, checkpoint, review notes and existing `placement.md` and `placements.json` where present. Check the matching asset IDs. A scene is a composition and has no separate map position.

## Match only what the evidence locates

1. Use the existing `world/generated/placement.json` and `summary.json` when current. Run `npm run map` for missing or stale generated data. Keep the combined road and building IDs. Use local metres east and north. The viewer flips Y for display. Keep the sprite anchor, footprint center and any observed doorway distinct. Walking scale is unresolved.
2. Establish the visible stretch from supported cross streets, a distinctive public landmark or an owner-supplied route. Test travel direction, road side, turns, offsets, gaps, footprint order and camera visibility. Check both directions if uncertain. No external geocoding or uploads.
3. For a placement task, update the study's private `placement.md` with anonymous IDs, view evidence, alternatives, gaps and confidence. Preserve prior decisions. A passing vehicle is a temporary observation. Never infer ownership, occupancy, memorials or burial locations.
4. **Example** — Two similar roofs match a clip. A title, timestamp or pixel distance cannot distinguish them. Keep both alternatives in the notes, omit the match and identify the missing cross-street view. If a verified turn and observed gap uniquely support one footprint, propose its source ID and center as a candidate. Only explicit owner confirmation of that match can make it `confirmed`.

## Verify or build

```sh
node .agents/skills/kaplan-place/scripts/place.mjs "review/your-study" --check
node .agents/skills/kaplan-place/scripts/place.mjs "review/your-study"
```

The first command validates IDs, version, status and bounds and reports counts without writing. Stop there for a status check. The second builds `placement.html` beside the recipes. Open it locally. Search and zoom to check the location. A footprint click proposes its center. For roadside objects choose the road and then the ground point. Drag to pan.

For requested proposals, merge supported changes into the existing file. A browser download is a draft until saved as `placements.json` in the same study. Compare it with prior decisions before saving. New files use `{"version":1,"sha256":"<combined_sha256 from summary.json>","matches":{}}`. A match is keyed by asset ID and contains `{"feature":"<source ID>","point":[x,y],"status":"candidate"}`. Keep ambiguous objects unplaced. Recheck, rebuild and verify the actual markers after saving.

- **Map version error** — Rebuild from the pinned sources and compare the prior version. The helper recognizes the original grid. Never force acceptance by replacing a mismatched hash.
- **Invalid match** — Check anonymous ID, feature, point length, metre bounds and status against the source. Preserve existing confirmations. A passing check cannot establish a real-world match.
- Report `proposed`, `confirmed` and `unplaced` counts, evidence gaps and the local overlay when built. `candidates` is the total number of eligible assets. Keep coordinates and private links out of logs, tracked files and public builds. Future approved geometry corrections belong in `world/` keyed by source feature ID.
