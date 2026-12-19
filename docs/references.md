# Kaplan building atlas

Use one map to find the aerial and possible street views for a building. The atlas opens directly from disk and works offline. Opening Google Maps sends the building coordinates to Google. Street View sends the selected camera position and viewing direction. For buildings without a matched photo, the nearby link uses the closest available camera. Check the view before relying on it.

## Set up a local copy

Start with the [repository setup](../README.md#run-locally). Each teammate needs their own authorized copies of the same two extracted sources. The builder reads the following paths from the repository root.

| Input | Check before building |
| --- | --- |
| `world/reference-data/kaplan-all-buildings-aerial/kaplan-all-buildings-aerial/` | The [aerial package](../world/reference-data/README.md) contains `buildings.json` and `images/`. Keep its original nesting. |
| `review/kaplan-streetview/2026-12/` | Keep the complete local archive together, including `plan.json`, `verification.json`, `status.json`, the download ledger, points and paired files in `images/`. |

Run these commands from the root. The first builds the normal city map and a separate private library. The second verifies sources, alignment and the generated library without writing.

```sh
npm run references
node scripts/python.mjs -m pipeline.references --check
```

Open `references/kaplan/index.html`. The library needs about 1 GB of additional space. It contains independent copies of the relevant source files, preserving the original photo bytes, sidecars and attribution. Originals, download history, approvals and the game stay separate. The atlas omits the archive's operational logs, traffic reports and billing state.

The shared repository contains the builder, template, tests and instructions. The two extracted inputs and the complete `references/` tree are ignored. The pre-existing aerial ZIP is still a Git LFS asset. No street photos or private matches belong in Git, in a deployment or in a bug report. Reproduce the library locally instead of sending it. Compare the SHA-256 of `references/kaplan/catalog/files.json` privately between machines running the same version to check for identical outputs. Keep manual decisions separate.

## Find a building

- Search by street, short key or full building ID. Use **Whole town** to see coverage. Drag to pan, scroll or use **+** and **−** to zoom. Click a footprint, then **Fit lot**. The orange outline and north-up aerial use the same metre grid. **Footprint** hides the outline on the small crop for inspection.
- The blue dot marks the actual camera. The wedge shows viewing direction and field of view. The dashed line points to the building center. Compare multiple angles and capture dates. Open an image at full size or use **Photo metadata** for the original sidecar.
- Filter by missing coverage or open **Browse all photos**. Search by approximate road, photo ID or capture month. **Without a candidate** includes every photo that did not pass the geometric test for any footprint.
- **Save reference brief** downloads a private JSON starting point. Keep it in `references/kaplan/work/<key>/` beside notes and decisions. Record which views you actually checked. Preserve any different IDs for separate buildings at one address. Use the [house production guide](../tools/houses/production.md) once the subject is established. A brief is not an art recipe or a confirmed placement.

## How alignment works

1. Rebuild the [combined placement map](map.md) and check the archive plan against its file hash. Keep the original extract and the western strip unchanged.
2. Require the original aerial ID set, release, axes and origin. Each building's center and full polygon must agree exactly with the city map. The original slice has 2,000 aerials. The 267 additional western buildings remain in the atlas without crops.
3. For each vertex, compute pixel X from the west edge and pixel Y from the north edge of the recorded crop bounds. The inspector and map use the same bounds. This checks geometric registration. A roof can differ from its footprint because of overhangs, vegetation, image dates or map errors.
4. Read the actual panorama location from the photo metadata. Convert to east and north metres using the [map factors](map.md). Measure the bearing to the building center clockwise from north. Keep cameras within 65 m whose horizontal field includes the center. Skip a ray crossing another mapped footprint. These are review heuristics. They can miss a partially visible building or include a view blocked by trees.
5. Rank by distance in metres plus 0.65 times the absolute angle off center in degrees. Prefer distinct camera positions before showing more angles of the same panorama. A view can be relevant to several buildings. This never confirms a house, address, entrance or use.

## Files and repeat builds

[Library layout](../pipeline/references.md) describes the folders. The full footprint ID identifies a building across machines. The eight-character prefix makes a convenient folder key. The build stops on a collision. Records include the map version, crop projection and candidate IDs. Join each candidate to `catalog/views.json` by ID. The sidecar has the same path as its photo with the extension changed to `.json`.

The builder checks each street image against its sidecar checksum. It records file hashes, reuses identical files and restores missing outputs. It stops before replacing a changed generated file or dropping previously indexed coverage. Preserve local edits in `work/` before restoring generated files. For an interrupted build, rerun with the original inputs. If a map version check fails, restore the matching sources. Never edit the original plan hash or reset a download ledger to make it pass.
