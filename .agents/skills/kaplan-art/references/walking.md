# Carry the approved study into play

For H5 the [approved scene](../../../../art-direction/h3-lane-v03/scene.png) is the target at native size. Use the [24 × 32 visitor](../../../../art-direction/h3-lane-v03/visitor-24x32.png) as a ruler. The [study notes](../../../../art-direction/h3-lane-v03/README.md) distinguish invented scenery from mapped geometry. Preserve the existing controls, camera, contact point, accessible lanes, trunk collision and depth order during an art pass.

## Look at the game before drawing

From the repository root run `npm run build` then `node .agents/skills/kaplan-art/scripts/compare-walk.mjs`. Open `materials.png` for paired H3 and game details at 3×, `comparison.png` for native gameplay beside H3, and `phone.png` for the first screen. The [helper](../scripts/compare-walk.mjs) saves a new local copy each time. The distances assume the current speed of three cells per second. The detail windows use the current entrance and junction. If the scene moves, inspect the matching area in the full frames.

The owner selected the two [upright](../../../../game/src/art/oak-a.png) [shade oaks](../../../../game/src/art/oak-b.png). Preserve their artwork and root anchors for H5. Follow the [ground and fence guide](ground.md) for what belongs around them. Skip tree generation when those trees are already in place.

Find the largest visible difference first. At this scale a thin stripe, identical little trees and flat lawn read like map symbols even in the right colors. Start with a resolved stretch of playable landscape at the entrance. Check the same treatment in motion through the next junction. Keep the scene anchored to the world as the camera moves.

## Paint at the visitor's scale

These are approximate visual measurements of H3. Adapt them to the map, keeping the route and important silhouettes recognizable at 1×.

| What H3 shows | How to build it into the walk |
| --- | --- |
| Warm lane about 45–65 px across in open areas | The H2 tiles mark a **centerline**. Carry earth beyond the 16 px cells in one connected shape. Join bends and forks, round the end and vary the shoulders over several tiles. Break the verge with bites of grass, small ochre patches and a few short peach strokes. Keep the center quiet. Remove dashed seams and ruler edges. |
| A mature, spreading oak reaches about 200 px into the frame | Give a sturdy upright trunk a small flare at its collision anchor. Divide it into several weight-bearing limbs. Grow overlapping leaf masses into one broad canopy. Deep teal pockets, fresh green lobes and broken yellow-green caps give depth. Let branches show through openings. Vary the reach and crown profiles of neighbors. |
| Cool broken shade falls from the oak across both lawn and earth | Project the canopy down and right from the roots, leaving gaps of sun. Put cooler blue-green on grass and muted mauve on dirt. Shape this shadow separately from the contact dark at the feet. A small rectangular patch under the trunk leaves the crown floating. |
| A receding fence and foreground shrubs frame the other side | Frame the near lane with capped posts, a peach face, cool return and thin dark rails behind. Sink bases into leafy clumps. Use solid edges or short runs with openings. Keep every lane reachable and identify invented scenery as fictional. |
| Strong edges, quiet stretches of grass | Anchor groups of bent, lit blades and shrubs at roots, corners and borders. Let irregular masses enter and leave the frame. Compare the size and contrast of a tuft with H3. Avoid an even distribution of tiny two-stroke marks across the field. |

## Replace a weak silhouette

**Draw an ordinary mature shade oak.** Use the owner's local reference for tree structure and H3 for the pixel treatment. A stout, nearly vertical gray-brown trunk rises from turf. It divides into several substantial, increasingly slender limbs. Side branches reach far out and turn up naturally. Smaller leafy branches fill the space between them, with glimpses of daylight and wood through a single, broad, irregular canopy. Nest the root flare in grass. Use a little warm afternoon light on upper bark ridges. Keep the mass of the trunk dark.

Check the silhouette with the grass and highlights hidden. A Y supporting a broccoli cap, a corkscrew trunk, exaggerated exposed roots, tiered flat pads of leaves or bright orange bands all lose the everyday oak. Redraw the structure if it reads as a sculpted bonsai. Change the height of the division, branch angles and crown outline between neighbors. Preserve the same natural growth habit across variants.

When repeated canvas edits still leave this problem, switch to a transparent sprite sheet. Use the built-in image generator with the approved [fictional H3 scene](../../../../art-direction/h3-lane-v03/scene.png) as a style reference when available. Start with one sheet, inspect it and integrate the strongest results into the actual walk. A useful brief is

> Original transparent game sprite sheet in the daylight pixel style of the supplied lane study. Four equal cells in two rows, transparent gutters, everything inside its own cell. Top row, two ordinary mature Louisiana yard oaks with straight, thick gray-brown trunks, subtle flared bases and full spreading crowns. The first divides low into several heavy ascending limbs and a long lateral branch. The second has a higher central leader and a more rounded crown. Each tree has a continuous, naturally uneven canopy full of overlapping leafy clusters, with a few openings that reveal finer branches. Deep teal recesses, mid green, broken yellow-green sunlit tops. Restrained warm bark accents. Sun from upper left. Bottom left, separate clumps of undergrowth and bent grass. Bottom right, pale capped fence posts with dark rails and planted bases. Use chunky stepped clusters that read beside a 32 px visitor. Leave out stylized twists, cut foliage tiers, exposed curling roots, ground, cast shadows, people, letters, frames and backgrounds.

Check transparency, gutters and actual bounds before choosing source rectangles. Draw each sprite at game scale with nearest-neighbor sampling. Anchor the visible roots to the collision point, even when the canvas has asymmetric padding. Check for halos and clipped tips on grass and dirt. Use only anonymous game assets in the build. Keep raw experiments local and verify new runtime assets against the public-file check.

If a usable sheet is unavailable, author separate stepped masks for the trunk, main limbs and several distinct leaf sprays. Compose those masks into different trees. Draw leaf clusters on both sides of the branches in depth. Check one complete tree in the starting view before distributing it.

Use the game's real layers. Keep the ground, cast shade, foot contact, visitor and depth-sorted scenery separable. Keep the approved PNG intact. A flattened backdrop would repeat its visitor and disconnect the path from the walk. Cache detailed art when helpful. Include the full extent of limbs and shadows when deciding what to draw at a camera edge. Watch for objects popping in, crawling edges, texture seams and a visitor lost under continuous foliage.

## Decide from the render

Rebuild and open the new comparison **during implementation**. If the entrance still looks like a grid diagram, change the scale and arrangement. If every tree reads as the same stamp, replace the silhouette as above. If shade never reaches the lane, follow it from a nearby crown onto the ground. Repair clear gaps and repeat the comparison on the route before finishing. Avoid solving a weak composition by scattering more grass.

Use the [walking tests](../../../../tests/walk.spec.ts) and [phone checks](../../kaplan-test/SKILL.md#check-the-walking-view). Keep a meaningful test of actual overlap when the artwork changes. Verify the visitor emerges, stands firmly in sun and shade, and can return. Judge the art separately with the [scene review](../../kaplan-review/SKILL.md#judge-a-walking-scene). Stop when the visible differences are choices of layout or individual shapes and the finish holds across views. Report any remaining shortfall and link the actual comparison.
