# From brief to review

## Define a reusable brief

Use only the relevant fields. Fill in reasonable fictional details where allowed. Resolve meaningful unknowns for real subjects before depicting them. Keep private source records out of external prompts.

```text
Subject, purpose and recognition cue
Deliverable and state (concept, native sprite, layer sheet, portrait, tile set)
Canvas, units, camera, contact point, occupied area
Silhouette, large color division, one material or sign of use
Shared light and palette roles, neighboring surface to test against
Directions, variants, what changes and what stays registered
Output, transparency, edge treatment and in-context review
```

For a generator, describe observable shapes, planes, palette relationships and framing. Request one clear view first if needed for consistency. For a sheet, reuse the established pose landmarks and palette in every cell. Text requests for exact pixels or a perfect grid cannot certify the returned file. Rebuild inconsistent cells on the native grid before calling the sheet ready.

### Example · a new character and portrait

> Draw a fictional ferry attendant as a transparent south-facing 24 × 32 walking-game study. Broad rain cape cut square at the waist, dark close curls with one high forelock, folded amber collar on a deep plum field, visible teal boots set apart. Show a little of the crown, upright face, small dark eyes, a clean shadow beneath the fringe and a broken light on the left shoulder. Keep the arms inside the frame and the soles on the bottom row. Use crisp connected shapes, one consistent pixel size, no labels, ground or soft halo.

> Draw a separate 128 × 128 dialogue bust of the same attendant looking slightly toward the text at screen left. Preserve the high forelock, cape angle and amber fold. Let one brow rise over a steady gaze. Carry the shadow from the curls across the far temple. Keep the collar visible below the chin. Leave space on the gaze side. For the listening variant change the brow, lids and mouth only.

### Example · a place for that person

> Design a small ferry ticket office for a square-grid town. Use the same light as the attendant. Show a broad shallow standing-seam roof, pale mint vertical boards and a dark recessed door one visitor high plus headroom. Align a worn step and clear landing under the door. Pair the amber collar color with a short rolled shade above a sliding window. Put a tied coil of rope against one end post. Keep the rail clear of the landing. Show the top of the deck and upright wall at constant scale. Deliver the building isolated on transparency with the footprint and entrance indicated on a separate review view.

The shared accent relates the assets. The dark cape should read against the pale boards. Test the figure in the darker doorway too. If the cape disappears, try a mid-value door plane around it before brightening the whole garment.

## Review only what the task needs

| Test | Failure | First correction |
| --- | --- | --- |
| Glance at 1×, cover the caption | Occupation or building type depends on text | Change the largest diagnostic shape |
| Fill the subjects solid | Cast or neighboring roofs merge | Change hair volume, stance, roofline or porch depth |
| Desaturate a copy | Feet, latch or pickup disappear | Move the neighboring value or simplify the background |
| Preview pale, dark and colored mattes | Light fringe, floating fleck or missing edge | Clean unintended alpha and matte contamination in source pixels |
| Compare at 4× nearest neighbor | Mixed pixel sizes, doubled outline, stray antialiasing | Rebuild inconsistent marks on the agreed grid |
| Play a walk over a stationary marker | Head jitters, shoes skate or a pin swaps sides | Check pivot, stance timing, then direction-specific layers |
| Toggle portrait expressions | Skull or costume jumps | Restore locked features and edit expression regions only |
| Repeat a tile and pan across a junction | Grid, obvious stamp, shimmer or missing corner | Repair border agreement, move rare marks to overlays, inspect renderer scale |
| Approach a building, walk behind it and return | False obstruction or disappearing actor | Check door target, collision base and depth split separately |
| Check a group at target zoom and phone size | One asset looks imported | Compare contour weight, relative brightness, light and feature size against an accepted neighbor |

For file delivery, verify actual canvas and frame dimensions, grid origin, margins, spacing, row order, anchor and expected alpha. Export lossless PNG when appropriate. Keep shadows separate when the engine supplies them. A sheet with four 24 × 32 cells across and four down has 16 cells at 96 × 128 before gutters. Inspect every frame for clipping. An enlarged preview is a separate file.

Record the version, source or fictional status, spec used, what changed, checks performed and unresolved questions. A missing runtime or missing neighbor means the corresponding check remains open. For a critique give an actionable observation such as “The bright sill crosses the visitor's eyes. Lower the sill three pixels or dim the section behind the head, then repeat the doorway test.”
