---
name: stardew-art
description: Apply original Stardew Valley-inspired pixel-art techniques to farm and town games. Use for walk cycles, modular character layers, tile seams, gameplay perspective and matching a set of assets.
---

# Stardew Valley art direction

Make an original place that feels inhabited at playing size. A passerby should recognize a neighbor by the back of their head, find the front door without a marker, and tell where the grass gives way to the road.

## Set the scale before drawing

Read the request and existing art rules. Carry forward the approved camera, units, palette roles, character proportions, light direction and level of detail. For Poodoo Prairie start with [$kaplan-art](../kaplan-art/SKILL.md) and the [Kaplan adaptation](references/kaplan.md). Use the other examples for technique. Elsewhere, if there is no spec, try a 16 px ground unit and a roughly two-unit standing figure. Treat the recipes as adjustable starting points. See [field studies](references/studies.md) for what is documented, what was observed and where to look.

For a new set, establish a small comparison strip with a person, doorway, fence and patch of ground. For one asset, use a temporary neighboring shape as a ruler. Match that strip through the batch. Keep the requested deliverable small when the user asks for only one thing.

## Match a gameplay reference

For a playable scene or an in-game preview, default to the gameplay camera. Keep the sky and horizon outside the frame, the ground continuous to the edges, the roof visible from above and the wall facing forward. Keep walking scale consistent along the route. A path can turn, branch or have irregular shoulders without narrowing toward a vanishing point. Reserve cinematic perspective, distant scenery and atmospheric effects for a requested illustration. When carrying a concept into gameplay, preserve the identity cues and rebuild the projection.

- **Set the actor first.** Compare visible figure height to viewport height and door height in the user's reference. A figure about 15% of the screen tall is a useful close view when the reference supports it. A 32 px figure in 208 native rows gives 15.4%. This example is not a permanent camera setting. Check transparent margins when measuring.
- **Use one pixel grid.** For an exact frame request, create a separate native sprite and place it at 1× in the game's renderer or a clearly identified mockup. Verify the actual frame, visible silhouette, baseline and on-screen ratio. Integer zoom enlarges the entire scene together. Prompt wording cannot enforce sprite dimensions.
- **Match density before polish.** Compare a patch of lawn, a wall and the actor at the same scale as the reference. Keep visual richness in object shapes and colors. Repeat simple crop tiles, let the lawn have broad plain patches and save strongest contrast for the figure and destination. Treat the drawing notes as alternatives. Skip unrequested sparkle, detailed reflections, extra props, grain and pervasive edge lights.
- **Use [$art-restraint](../art-restraint/SKILL.md) before the prompt and after rendering.** If the result reads as an illustration, fix camera and apparent pixel size before adding or removing objects. Stop when the action, place and character read clearly at play size.

## Select the drawing notes

- Use [Color, pixels and light](references/painting.md) for a new visual direction, surface treatment, lighting or a mismatch across assets.
- Use [People](references/people.md) for body construction, movement, modular clothing, expressions and portrait continuity.
- Use [Buildings](references/buildings.md) for facades, roof planes, house variations, doors, interiors and collision.
- Use [Landscape and objects](references/world.md) for paths, trees, water, crops, critters, fences, icons and seasonal changes.
- Use [Briefs and review](references/review.md) to turn a concept into a concrete request, check a batch or diagnose a weak result.

## Test one unit before repeating it

| Unit | Try first | If it fails |
| --- | --- | --- |
| Walker | Put two opposite contact poses over one ground line. Check the planted foot and any held object at 1×. | Restore the shared cell origin. Lift the free foot within the cell. Avoid recentering each silhouette. |
| Clothing | Toggle the layer over the same base in each requested direction. | Fix the direction mask or joint position before drawing color variants. |
| Building | Stand the same visitor inside the door and beside the nearest post. | Align the threshold, post base and foreground overlap before texturing the wall. |
| Ground tile | Repeat a 3 × 3 patch and pan across both axes. | Fix seams on opposite edges. Group any isolated bright marks that form a visible grid. |

For the Poodoo draft, an unpadded packed walk sheet has four 24 × 32 frames across each of four rows in south, west, east, north order. Check the 96 × 128 PNG with `node .agents/skills/kaplan-art/scripts/check-png.mjs sheet "generated-assets/example.png"` from the repository root. Read the actual direction from each pose. The checker labels rows by expected order and cannot recognize a reversed walk or identify feet. A moving sleeve can change the visible bounds while the anchor stays fixed.

## Draw in this order

1. **Name what should read first.** Pick one silhouette cue, one large color shape and one sign of use. For example, a low canopy sheltering a turquoise ticket window with a worn sill. Use subject-specific evidence for real people or places. Keep fictional studies clearly separate.
2. **Block the big shapes.** Use a square ground grid viewed from above with upright fronts and visible top surfaces. Keep paths parallel, verticals upright and distance at constant scale. Test three values before texture. A rich scene can still have a quiet walking surface.
3. **Make the light legible.** Give each material a small family of related colors. Start with the shadow under a projection. Add a lit lip or contact dark only where it clarifies depth. Soften interior seams relative to the outside edge. Break repeated textures with plain areas.
4. **Give the scene a point of interest.** Put the sharpest dark/light meeting at the eyes, latch, pickup or other focus. Check that the actor remains distinct against the most detailed neighbor. Remove decoration that competes.
5. **Inspect at 1× and in context.** Look again enlarged by an integer with nearest-neighbor sampling. Fix the source pixels. Compare silhouettes, feet, occlusion, edge seams and variants as applicable. Say what was actually checked and what remains conceptual.

Use the reference for visual principles. Invent the forms, layout, costume, palette and motifs. Avoid tracing, reskinning game sprites, reproducing the town layout or directing a model to render a named character. Keep the research images as links.

When asked to make art, produce the requested artwork with available permitted tools. A prompt alone serves a prompt request. Treat generated mockups as concepts until the pixel grid, dimensions, transparency and alignment actually check out. For critique, lead with the largest visible problem and the smallest edit that will fix it.
