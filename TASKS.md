# Poodoo Prairie tasks

The first playable milestone is one complete visit. Enter Holy Rosary, walk to a person, open a portrait, read a memory and return to the same spot. Use anonymous test content until the family approves real material.

**Start next with H6.** The [Holy Rosary overlay](world/holy-rosary-h1.json) records the provisional spawn. The [walking grid](docs/map.md#holy-rosary-walking-grid) describes the grounds. The [approved lane study](art-direction/h3-lane-v03/README.md) sets the visual direction.

## 0 · Foundation

- [x] **F1** Set up Phaser, TypeScript, Vite, Python, Chromium and the VS Code dev container. Pin npm packages and separate Windows and Linux installs.
- [x] **F2** Save the supplied cover unchanged. Introduce draft art and sprite rules, with separate spaces for references, candidates and approved assets.
- [x] **F3** Validate the supplied local-metre extract, render a north-up town map and focus the camera on the actual Holy Rosary polygon.
  - [x] Extend the map 800 m west. Preserve the original extract, join all 12 roads across the boundary and check both camera views online and offline.
- [x] **F4** Index private references incrementally. Verify a repeat scan, a modification and a removal without touching approved files.
- [x] **F5** Add five project skills, a production build and automated desktop and phone-sized preview checks.
- [x] **F6** Publish the [map preview on Cloudflare Pages](https://poodoo-9ar.pages.dev/), check the public files against the build and test both map views on desktop and phone-sized Chromium.
- [x] **F7** Deploy [poodoo.town](https://poodoo.town/) with a Workers custom domain, verify the HTTPS certificate and map navigation on desktop and phone-sized Chromium, and keep the Pages mirror working.
- [x] **F8** Make the preview an installable progressive web app. Verify Chromium installability and reopen both map views offline after visiting only the cover on desktop and phone-sized screens.

## 1 · Make Holy Rosary walkable

| Done | Task | Depends on | Acceptance check |
| --- | --- | --- | --- |
| [x] | **H1** Record an entrance, lane junctions and uncertainties in a local overlay. | F3 | Compare the three service roads against available references. Mark a provisional spawn if the gate is unknown. Never infer a grave from a building or point of interest. |
| [x] | **H2** Choose the walking scale and compile the cemetery into tiles. | F3 | One command emits terrain, paths, obstacles and spawn coordinates. Identical inputs produce identical output. All lane junctions connect after rounding. |
| [x] | **H3** Draw a small reference scene and agree on the [art direction](art-direction/h3-lane-v03/README.md). | F2 | Review one stretch of lane, grass, a tree, fencing and an anonymous 24 × 32 visitor at native size. Establish perspective, lighting and contrast. |
| [x] | **H4** Implement movement, camera follow and collision. | H1, H2 | Walk by keyboard and touch, stay inside the area, avoid obstacles and return to the entrance without getting stuck. |
| [x] | **H5** Apply the approved terrain and scenery. | H3, H4 | The visitor passes behind trees, feet stay on the ground and paths remain readable at phone size. |
| [ ] | **H6** Add route tests. | H4 | Check entrance-to-meeting-point and return routes, blocked cells and out-of-bounds movement. Save screenshots on failure. |

## 2 · Complete a visit

- [ ] **V1 · Shared sprite rig** — After H3, render interchangeable layers in four directions with four frames each. Test transparent edges and a stable foot position for every frame.
- [ ] **V2 · First encounter** — After H4 and V1, place an anonymous visitor beside a reachable lane. Show an interaction prompt only within range. Pause movement while a conversation is open.
- [ ] **V3 · Portrait and memory** — After V2, connect a separate 128 × 128 portrait, optional full illustration and sourced memory. Use clearly marked sample content while references are missing. Closing the panel restores movement and focus.
- [ ] **V4 · Journal** — After V3, unlock a local entry once, reopen it after reload and support a local reset. Keep private entries outside shared builds.
- [ ] **V5 · Milestone check** — After H5, H6 and V3, automate the full visit from title to exploration and back. Review screenshots and record unresolved questions. Verify any real person's likeness and words with the owner before use.
- [ ] **V6 · Family cast** — After approval of the first encounter, build the five proposed family characters from authorized references. Track approvals privately, including the source of each memory.

## 3 · Creator Studio

- [ ] **C1** Reuse the V1 layers for a creator with skin tone, body shape, hair, facial hair, glasses, hats, clothing and shoes. Preview the same four walking directions used in the game.
- [ ] **C2** Save a versioned character recipe and wardrobe locally. Confirm that creating, editing, reloading and entering the world preserve the appearance.
- [ ] **C3** Add optional photo-assisted component selection with an editable preview. Require an explicit choice of photo and destination before any external processing. Keep the manual path free and usable offline.
- [ ] **C4** Add private loved-one drafts with optional portrait, preferred name, location and sourced recollection. Require human review before any shared appearance. Provide correction and removal controls.

## 4 · Reduce work between batches

These tasks can run alongside the first visit once the relevant input formats are settled.

- [ ] **P1** Extend F4 with stable reference IDs and an interrupted-job queue. Test duplicate files, renames, failed reads, same-size edits, restart and retry without regenerating unchanged candidates.
- [ ] **P2** Produce local thumbnails and video contact sheets with FFmpeg. Associate notes with timestamps. Keep original media unchanged and highlight uncertain dates, locations or names.
  - [x] [Kaplan street study](.agents/skills/kaplan-street/SKILL.md) handles local street references. Test a photo, video contact sheet, timestamped crops, sample limit, private gallery and continuation from a saved position.
  - [x] [Private building atlas](docs/references.md) aligns aerials by source ID and footprint, keeps possible street views separate from confirmed locations and lists gaps. Check an obscured sight line, repeat builds, desktop and phone browsing and the Git exclusions.
- [ ] **P3** Generate deterministic scenery and sprite candidates from a reference, a versioned palette and a seed. Keep provenance and output hashes. Skip approved assets.
  - [x] [House factory v1](tools/houses/README.md) renders hand-authored house recipes. Check the three examples, repeat the batch, revise one house and skip an approved ID. Other scenery and the walking rig remain open.
  - [x] [House layers](tools/houses/README.md#compare-layouts-and-export-layers) support unequal bay widths and a separate parking roof. Flag repaints and mirrors, save and reopen the recipe and reassemble the exported parts at all four times.
  - [x] [Time of day](tools/houses/README.md#time-of-day) renders the same recipes at dawn, by day, in the evening and at night. Check matching editor exports, unchanged silhouettes and door positions, and reuse of separate lighting revisions.
  - [x] [Street objects](.agents/skills/kaplan-street/references/objects.md) preserve custom shapes and placement in editable layers. Compare the fictional shop, tree and pickup at native scale with the sign on and off.
  - [x] [Cottage composition](.agents/skills/kaplan-houses/references/cottage.md) checks a private palette and combines four local PNG layers. Verify layer order, repeat exports, changed sprites, alpha, palette membership and exact 5× blocks using synthetic inputs. Remote generation remains untested.
- [ ] **P4** Add a local comparison gallery with approve, reject and regenerate actions. Keep an audit trail and immutable prior versions. Rejecting a candidate leaves the current game unchanged.
- [ ] **P5** Combine intake, generation, a disposable development build, checks and review into one resumable command. Test a new reference and a second no-change run. Report counts, failures and items needing a decision.
- [ ] **P6** Add optional scheduling only after a successful manual batch. Set retry and spending limits before enabling any paid work. Keep publishing and approval manual.

## 5 · Grow the town

- [ ] **T1** Add optional Overture and OpenStreetMap refresh adapters with per-source provenance. Compare each refresh with the pinned extract and preserve local overrides. Verify distribution notices and database licensing before sharing a build.
- [ ] **T2** After V5, extend the route toward the church, Cushing Avenue and downtown. Validate street connections, crossings and walking times before expanding into residential blocks.
- [ ] **T3** Add location histories, recipes and period-specific overlays using only sourced dates and memories. Make it clear which era is on screen.
- [ ] **T4** Design private family worlds and an opt-in community space with access control, moderation and withdrawal before accepting contributions about homes, people or businesses.

## Decisions to revisit

The cover sets the mood. The palette and proportions remain drafts. No automatic external art service, paid processing, social sharing or overnight schedule is enabled. Choose tools for those steps when a working local example makes the tradeoffs clear.
