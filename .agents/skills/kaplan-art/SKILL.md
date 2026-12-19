---
name: kaplan-art
description: Make, revise, prompt or review Poodoo Prairie artwork, including H5 terrain and scenery, playable scenes matching approved H3, short art requests, social cards, covers, sprites, portraits, buildings, props and UI.
---

# Make the requested artwork

Identify the deliverable first. A prompt request ends with usable prompt text. A critique identifies the strongest mismatch and a concrete correction. An art request ends with the actual candidate and a local link. For an edit, carry forward the existing subject, approved choices and requested dimensions. Use related skills for the specific decision at hand and return here for the final comparison.

For **H5 or playable terrain**, start with the [playable comparison](references/walking.md#look-at-the-game-before-drawing) and [H3 grass, fencing and shade](references/ground.md). Keep the selected yard oaks. Finish all requested materials together in the game and check the route at native size. Use the [oak workflow](references/walking.md#replace-a-weak-silhouette) only for new tree art.

## Before the first render

For adjoining yards, draw a continuous grass base and distribute texture across the whole block. Avoid rectangular color fills or texture resets at parcel edges. Tie visible transitions to features such as shade, worn paths or planting beds. Check the lawn alone and the assembled street at native size and display width in daylight and night lighting. Fix any unexplained bands before delivery.

Open [Liberty Rice Mill v03](../../../game/public/art/liberty-rice-mill.png) **as an image** and read the [visual standard](references/style.md). For homes or daylight streets also view `art-direction/approved-examples/kaplan-houses-daylight-v01.png` locally when available. Do this even if the request just says “make artwork”, adds a social card during publishing or names only the subject. Follow an explicit style change for that request.

Separate **what to draw** from **how to draw it**. Keep the subject's proportions, pose and two or three identifying shapes. Use the mill's chunky steps, strong dark contours, grouped light and shadow and broad areas of uninterrupted color. Choose the weather and composition for this scene. The cover's sunset, fireflies and framing branches are specific to that picture.

For example, a drive-in restaurant can read from its long low canopy, angled sign and one open car bay. Give the canopy a bright lip and one connected shadow underneath. Check recognition with the lettering hidden. For a character, put the same care into the silhouette, expression and stance. Spend the sharpest contrast on the face or gesture.

For image generation, use the public v03 artwork as a visual style reference when the tool supports it and its use is permitted. Include the specific shape and lighting decisions in the **first** prompt. “Polished 16-bit pixel art” alone leaves the scale open. Keep local-only examples and personal material local. When drawing by hand or in code, design on a coarse grid from the start. A larger export should enlarge the steps without adding more marks.

## Choose the production path

For a cottage-style house or PixelLab study, use the [private cottage workflow](../kaplan-houses/references/cottage.md). Keep the building separate from the background, landscaping and foreground. Check the native sprite before composing.

| Request | First useful result | Reject and repair |
| --- | --- | --- |
| Cover, card or illustration | A composition with a recognizable subject, focal contrast and space for any exact wording | If the title crowds the silhouette at thumbnail size, change framing or lettering before adding effects. |
| Walkable scene | Elevated view, upright fronts, visible roofs and a visitor standing beside the destination | If a horizon or tapering road makes the visitor shrink with distance, rebuild the projection on a square grid. |
| Sprite or walk cycle | Native transparent frame with fixed contact point. See [people and motion](../stardew-art/references/people.md). | If the frame is trimmed or the actor slides, restore the cell and align contacts before making variants. |
| House or local street media | Use [$kaplan-houses](../kaplan-houses/SKILL.md) for a recipe or [$kaplan-street](../kaplan-street/SKILL.md) for a study from specified local media. | A guessed feature can change the place. Resolve it from another authorized view or document it as unknown. |

## Finish a reference scene

For walking scenes, open the [current mill social card](../../../game/public/art/poodoo-wide.jpg) at full size **before drawing**. Study its lower fence, foliage and path as closely as the building. Use [the scene guide](references/style.md#bring-the-mill-into-a-walking-scene) to carry that finish into the gameplay camera. Keep the chosen time of day and the visitor's scale.

Follow the [project completion steps](../../../AGENTS.md#finish-an-assigned-task). Make a complete candidate, export it and look at the result. If drawing in code, use authored pixel clusters for the important silhouettes and material changes. A rectangle for a path and a polygon for a crown are useful for blocking out scale. Finish those shapes before presenting the scene.

For walking scenes, use the [approved H3 lane study](../../../art-direction/h3-lane-v03/README.md) for perspective, lighting and contrast. Place the actual anonymous 24 × 32 frame at 1×. Inspect the scene and frame separately. Compare the scene with the social card at equal width and use the [scene review](../kaplan-review/SKILL.md#judge-a-walking-scene) to decide whether to revise. Preserve v03 when proposing variants.

## Fit the subject

Apply [$kaplan-culture](../kaplan-culture/SKILL.md) to the brief and the rendered candidate. Check the setting, local wording, food and memorial details before handing it to review.

When a home is visible, apply [$kaplan-houses](../kaplan-houses/SKILL.md) to the brief and the result. Compare rooflines, entrances, parking and upkeep across the batch.

Use [$art-restraint](../art-restraint/SKILL.md) to compare camera, pixel scale and surface detail with the requested reference. Keep the walking surface quiet and test the actual character frame at play size.

Use `art-direction/palette.json` for draft color roles. For sprites check `art-direction/character-rules.json` for frame dimensions, foot anchor, layer order and direction order. Both JSON files are drafts.

## Before delivery

View the actual export beside v03 at equal display width, then at its intended size. Compare a stepped contour, a shadow and an open patch. If leaves turn to flecks, siding to stripes or lettering to smooth poster type, redraw in larger connected shapes. If the result feels like a placeholder, refine the pose, proportions or distinctive construction. Recheck the revision before presenting it as finished. If only a prompt was reviewed, say so.

**Social cards show the game's level of detail.** Use the actual game asset when available and authorized. Otherwise compare the subject at the same size as its game counterpart, including the daylight houses for residential art. Match the steps along an eave, the number of tones in a window and the spacing of marks on a wall. Keep that detail budget even on a large canvas. Use composition, lettering and light for emphasis. Check the thumbnail crop and exact requested wording. For a batch, check one representative render before repeating the treatment.

For a PNG run `node .agents/skills/kaplan-art/scripts/check-png.mjs frame "generated-assets/example.png"` from the repository root with the actual path and layout. The [offline checker](scripts/check-png.mjs) accepts `image` for general PNGs, `portrait` for the draft bust, `frame` for one complete walker or `sheet` for a complete packed cycle with one direction per row and no gutters. Use `image` for optional layers or custom formats. Inspect flagged cells at 1×. Bounds are inclusive left, top, right, bottom within the cell. `partial` counts translucent pixels that may indicate a halo. A clean report still needs a visual comparison and a motion check for animation.

Keep new candidates under `generated-assets/` with a distinct version and anonymous source reference. Check only the requested variants. Keep portraits separate. Never overwrite approved originals or send personal references to an art provider. Identify missing source material rather than inventing a likeness.
