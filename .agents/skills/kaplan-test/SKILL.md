---
name: kaplan-test
description: Verify local Poodoo Prairie builds, skill routing, data processing, offline editors, map navigation and walking controls. Check touch interaction and the initial desktop and phone layouts.
---

# Verify the requested behavior

From the repository root use `npm run check` after code changes. It runs the form guard, Python and Node tests, production build and local Playwright suite. For diagnosis or a narrower test request choose the smallest relevant command.

| Area | Focused command |
| --- | --- |
| Form guard | `npm run check:forms` |
| Map, intake, hooks and Node helpers | `npm test` |
| Map only | `node scripts/python.mjs -m unittest discover -s tests -p test_pipeline.py -k MapTests -v` |
| Holy Rosary walking grid | `npm run tiles` then `node scripts/python.mjs -m unittest discover -s tests -p test_tiles.py -v` |
| Intake only | `node scripts/python.mjs -m unittest discover -s tests -p test_pipeline.py -k InboxTests -v` |
| Skill selection | `node --test tests/kaplan-skills.mjs tests/kaplan-art.mjs` |
| Browser build and all local flows | `npm run test:e2e` |
| Walking layout, movement and collision | `npm run build` then `npx --no-install playwright test tests/walk.spec.ts` |
| One browser failure after a successful build | `npx --no-install playwright test tests/atlas.spec.ts --project=mobile --workers=1` with the affected spec and project |

Other specs include `pwa.spec.ts`, `art-checks.spec.mjs`, `houses.spec.mjs`, `street.spec.mjs` and `placement.spec.mjs`. The last four use synthetic inputs. Keep deployment and live-site checks outside a local test request.

For assigned implementation work, match each acceptance check to an actual result. A passing baseline leaves a missing feature untested. If the requested output is still absent, return to implementation and rerun the relevant check. Finish with the [project checks](../../../AGENTS.md#finish-an-assigned-task), including whitespace and newly created files.

## Diagnose the first failure

1. Check Node 24, dependencies from the lockfile and Python 3.11+ via `node scripts/python.mjs --version`. On a fresh checkout see [setup](../../../README.md#run-locally). If Chromium is missing use `npm run browser:install`. A skipped video test needs local FFmpeg and ffprobe for coverage.
2. Playwright starts its own production preview on port 4173. Run browser suites serially. If the port is occupied, stop only a stale preview you started or use a free port in a temporary config for both server and base URL. Leave unrelated processes alone.
3. Save needed failure evidence before another browser run replaces it. Reproduce with the focused command, fix the cause within scope, run the focused check again and finish with the full check after code changes. A failure before Playwright means there are no fresh captures from that run.

## Inspect visual changes

Find the output root with `node -p "require('node:path').join(require('node:os').tmpdir(),'poodoo-prairie-tests')"`. In the current atlas results open `cover.png`, `town.png` and `cemetery.png` for desktop and mobile. Check readable controls and banner, populated western strip, green boundary, 2.8 km to 400 m focus and return navigation. Inspect the matching editor or gallery captures for changes there. For a requested comparison use [$kaplan-review](../kaplan-review/SKILL.md).

For interactive views, check what the player sees **on entry**. Wait for fonts and the scene, then take a viewport screenshot before moving focus, scrolling or taking an element screenshot. Playwright can scroll a target into view automatically. A visible element or a full-page capture can hide a clipped control.

### Check the walking view

1. Follow **Explore map → Walk Holy Rosary**. Use [the walking tests](../../../tests/walk.spec.ts) to check the whole canvas and all four buttons together. Use `toBeInViewport({ ratio: 1 })` and check that each button receives input at its center. Inspect `walking-initial.png` and a short phone in both orientations. Check for overlap with the sticky banner and horizontal overflow.
2. Hold and release a direction by touch on mobile and by keyboard on desktop. Verify the scene moves, stops and allows a return. A tap alone can miss a broken hold. Compare the moving view with the initial frame at the same scale.
3. If interaction works only after scrolling, reproduce with the original screen size and fix the layout. Keep the failing size in the regression test. Repeat the entry check and inspect the new captures before marking the task complete.

For foreground scenery, check for a visible feature of the visitor before, during and after overlap. Counting bark-colored pixels can pass even when clothing covers the trunk. If the check changes with the art, verify in a disposable copy that drawing the visitor on top of every tree makes the overlap test fail.

Report commands, failures and relevant skips, the behavior actually exercised, and which outputs you saw. Distinguish the sampled movement and footprint checks from a complete route test.
