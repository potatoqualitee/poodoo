---
name: kaplan-test
description: Verify Poodoo Prairie builds, local data processing, and desktop and mobile map navigation. Use after pipeline or game changes.
---

Run `npm run check` at the repo root. It tests the importer and inbox, builds the browser bundle, then runs Playwright on port 4173. Use `npm test` or `npm run test:e2e` to isolate failures. If Chromium is missing, use `npm run browser:install`.

Inspect the cover, town and cemetery PNGs in the system temporary directory under `poodoo-prairie-tests`. Verify that the map changes scale, that the boundary stays visible and that returning to the title works. Report failures with the reproducing command. The map preview does not exercise player movement or collisions.
