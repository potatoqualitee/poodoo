---
name: kaplan-map
description: Rebuild or debug the Poodoo Prairie map preview from the Kaplan metre-based Overture extract, including Holy Rosary.
---

Read `docs/map.md`. Run `npm run map`, inspect `world/generated/summary.json`, then run `npm test`. For visual changes also use `npm run test:e2e`.

Fix transforms in `pipeline/map.py`, never the source extract or generated JSON. Check the north-up orientation, cemetery land-use polygon and road connectivity. Keep future hand corrections separate and keyed by source feature ID. The place pin, building footprints and lanes are not burial records. Flag missing geometry or conflicting references.
