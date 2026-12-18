---
name: kaplan-place
description: Align a local Poodoo Prairie street study with Kaplan's actual roads and building footprints. Use after kaplan-street to review placement evidence, unresolved locations and an offline map overlay.
---

# Place a street study

Read [map notes](../../../docs/map.md) and the study's recipes, checkpoint, review notes and any existing placement evidence. Use the specified directory under `review/`. For a media path, use the [street helper](../kaplan-street/scripts/street.mjs) with that path alone to locate its existing study. Do not start a new conversion, change the public map or advance the footage.

1. Establish which stretch is visible from supported cross streets, a distinctive public landmark or an owner-supplied route. Check travel direction, side of road, turns, offsets, footprint order, gaps and what the camera can actually see. Do not turn a clip title, timestamp, pixel distance, or one similar roof into a location. Check both travel directions if uncertain. No external geocoding or uploads.
2. Read `kaplan-2km.json` locally. Its roads and buildings retain stable source IDs. The Phaser preview omits those IDs. Work in metres east and north from the supplied origin. A sprite anchor and a footprint center are different. Record the observed front and approximate doorway separately if supported. Pixel scale for walking remains undecided. Never infer occupancy, ownership, memorials or burial locations.
3. Keep a private `placement.md` in the study directory. For each anonymous asset ID, record the supporting view IDs, route, side, neighbors, alternatives, gaps and confidence. Record a passing vehicle as a temporary observation, never as permanent parking. If a location is ambiguous, outside the extract or unsupported, leave it unplaced and name the most useful missing landmark or view.
4. Run `node .agents/skills/kaplan-place/scripts/place.mjs review/your-study` from the repository root. Open `placement.html` locally. It displays the actual north-up map and starts with all assets unplaced unless `placements.json` already exists. Road search and zoom aid comparison. Selecting a footprint proposes its center. Selecting a road followed by a ground point proposes a roadside object. Drag to pan. A proposal is not an approval.
5. To persist suggestions, use the downloaded JSON in that same private study directory or write it directly from supported evidence. Use `{"version":1,"sha256":"<extract SHA-256>","matches":{}}`. Each matched asset ID maps to `{"feature":"<road or building source ID>","point":[x,y],"status":"candidate"}`. Omit unresolved items. Only use `confirmed` on explicit owner confirmation of that match. Preserve earlier decisions. Rebuild and verify markers against the evidence. Report candidate, confirmed and unplaced counts and link the private overlay.

Map proposals stay separate from the artwork, so a placement correction does not require redrawing the object. Leave private links and coordinates out of tracked files, logs and public builds. Any future approved geometry corrections belong in `world/` keyed by source feature ID.
