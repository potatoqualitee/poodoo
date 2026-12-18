# Keeping a house recognizable through edits

## Decide what the view supports

Pick the elevation that shows the approach. Write its openings in order and mark where the wall turns. Check a second angle when a post, tree or passing vehicle hides a bay. Keep a window on a return wall out of the front row. A visible landing can locate a probable entry without establishing the door itself.

In the study's private `review.md`, record the anonymous subject, view IDs, times, side of the road and these distinctions for each consequential choice.

| What the views establish | How to handle it |
| --- | --- |
| Observed and representable | Name the feature and the recipe field or layer that carries it. Check the actual render for extra details coupled to that control. |
| Observed but lost by the preset | Record the closest preset, what it changed and the correction. Use an editable layer when the difference affects recognition, access or silhouette. |
| Obscured or conflicting | State what is unknown and which angle would settle it. Hold a house requiring a guessed entrance. A partial elevation may be documented separately if requested. |
| Illustrative | Label palette substitutions, simulated light, preview paths, guessed spacing and other display conventions. Never cite a default as source evidence. |

For a house-only request, log storefronts, landmarks and unsupported features separately. Preserve the sample limit even if the last subject needs another view. Do not silently add a replacement during review.

## Choose the recipe before polishing

The [House factory](../../../../tools/houses/README.md) is quickest when the front fits its controls. Check the following couplings in a daylight render before making variants.

| v1 constraint | What to check | Editable alternative when it matters |
| --- | --- | --- |
| Two to six equal bays, exactly one `Door` | `Wall` depicts a solid surface. Neither `Wall` nor a dark panel proves what is behind an obstruction. A `Pair` fixes the division. | Keep unknowns in the evidence notes. Give confirmed openings separate groups with observed widths, heights, divisions and offsets. |
| One roof choice and one surface | A cross gable has a fixed span. Parking extends the main roof. | Draw the main slope, projection and independent parking cover with their own eaves. Maintain the open space under the cover. |
| Porch selection raises the base and adds rails, posts and steps | A shallow entry under the main eave can acquire an entire raised porch. | Separate landing height, skirt, rail runs, post positions, canopy and entry. Leave a visitor-width opening at the steps. |
| Shared accent, preset garden and pickup toggle | Shutter color can recolor the door. A continuous hedge can cover a gap. A parked vehicle may be a different type or on another lot. | Split paint roles and planting clusters. Omit unsupported vehicles. Keep any requested, documented vehicle movable. |

When v1 fits, edit `houses.json`, keep the ID, seed and refs, then save and reopen the collection. House validation rejects extra fields. When a defining shape falls outside v1, use a [layered Street Studio object](objects.md) in `objects.json`. This is a separate JSON format edited by layer. The House factory's **Open recipes** reads only the house collection.

### Recover a manual refinement

1. Keep the original recipe, its revision and the reviewed SVGs intact. Work in a separate private revision. For each change, name the affected group, its evidence, the old behavior and the intended result.
2. Transfer the corrected geometry to named layers in drawing order. Preserve the native canvas and translate local coordinates into sprite coordinates. Keep the verified threshold as the placement anchor. If entry is unknown, document a ground anchor without assigning it doorway meaning. Use one geometry across all lights. Give paint roles distinct keys when they should be edited independently.
3. Use a single daylight color for automatic lighting or a four-color array in dawn, day, evening, night order for a deliberate exception. Keep lamp colors and roof highlights separate from base materials. Check each light against its own reference render. A pasted SVG, per-ID script branch or four flattened images leave the change outside the recipe.
4. On conversion from house to object, retain the original house ID in a private crosswalk to the new object ID. Carry over the saved view IDs. Keep the earlier version outside the active collection and update any scene placements to point to the chosen version. The helper counts an active house and its replacement object separately. Never bypass an approval by changing IDs.
5. Regenerate from saved JSON in a clean local output directory. With the same renderer and browser, compare PNG hashes against the intended renders. If they differ, inspect decoded pixels, dimensions, transparent margins and anchor coordinates. Record differences before calling a correction reproducible. Make one isolated edit in a copy, such as shortening a rail, and confirm unrelated geometry stays fixed.

## Before a full pass

- Review the sample from saved recipes at 1× and integer zoom. Check roof breaks, opening order, approach, parking void and planting gaps with labels hidden. Record any correction still living only in an export. Keep the accepted recipe version and unresolved evidence explicit.
- Prefer improving the shared controls for recurring, verified differences. Prioritize independent porch and foundation controls, adjustable openings, roof sections and separate parking covers. Test new options with fictional fixtures, editor save and reopen, unchanged legacy recipes and four aligned renders. These are proposed extensions. Use the existing layered format until implemented.
- Reconcile the active study with any separate review gallery. Check source fingerprints, last subject, travel side, skipped intervals, duplicates across clips and next time **per source**. A cursor can be ahead of an unchecked roadside. Use `--from` for overlap after authorization. Do not advance it to the end of a sampled sheet.
- Leave the study in `review` while discussing changes. Only an explicit continuation starts the full pass. Preserve the requested subject scope on continuation.
