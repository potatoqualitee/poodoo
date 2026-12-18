# Grass, fencing and shade at walking scale

Open [approved H3](../../../../art-direction/h3-lane-v03/scene.png) and the [three comparison images](walking.md#look-at-the-game-before-drawing). The selected upright oaks stay in place. Use the 24 × 32 visitor to judge scale. The numbers below are approximate measurements from the 300 × 328 study, useful for matching its finish at 1×.

## Compose the near lane

Give the first playable screen the same care as the study. A short run of fence should be easy to find beside the open lane, with grass growing around its feet. Let greenery enter a corner. Connect a nearby oak to the verge and dirt with broken shade. Keep the warm walking surface immediately readable. Follow the actual map even where the lane runs sideways.

Build a reusable set of pieces and carry them along the walk. Place details in world space. Check that they stay put while walking back.

## When the first version looks sparse

Compare the **visible** picture after every layer has been drawn. These failures have survived passing movement tests. Fix each one you see in the same assignment.

| What the player sees | Next drawing pass |
| --- | --- |
| One repeated three-prong grass stamp | Sketch several silhouettes on a 2 px grid from the enlarged grass detail. Try a low leaning fan, a broad divided clump and a small paired sprout. Changing a highlight alone leaves the same outline. Group them around banks of interlocking dark and sunlit leaves, especially where a trunk or post meets bare lawn. |
| A level bar disappearing behind the closest oak | Find a gap between crowns in the final render. Frame the verge with a complete visible bay, and another run visible later in the walk. Try a short return or offset where the fence changes direction. Carry thin rails into the shaded sides of the posts. Step the caps and let weeds overlap the base in uneven groups. Match collision and drawing order to the finished shape. |
| A stair-stepped slab with rectangular holes, or a shadow that misses the lane | Sketch the canopy footprint as overlapping irregular leaf sprays on a 2–3 px grid. Connect it to the roots, then carve sunlit channels into its outer edge and leave a few islands of light. Trace one continuous sweep across a lane in the opening stretch. Preserve the grass silhouettes and dirt marks beneath the shade. |
| A long straight band of earth with a repeating dark border | Let broad bulges and hollows along each shoulder span several cells. Interrupt the border with earth and short grass. Scatter a few varied warm chips along the path. Keep the route center continuous. |

## Inspect the three H3 details

Read each column of `materials.png` from top to bottom. Start at the center of the H3 crop and follow the darks. Match how those darks hold the shapes together in the game. Use the close-up to locate the problem, then judge the result at 1×.

- **Left column.** Count the blades that have a deep green gap all the way down to the shared foot. If the lower tuft looks like a yellow triangle on a horizontal line, paint the gaps and green return planes into the clump. Keep the brightest color near the tips. Check that the blades visibly join the foot. A middle green too close to the lawn leaves bright blades floating above a detached dark line.
- **Middle.** Look for a continuous plum outline down the post, a dark joint under each rail and a substantial clump that climbs in front of one corner of the post. Look at how a second layer of leaf shapes breaks up the bare lawn. Make a few bold groups big enough to touch, particularly at the ends. Preserve the walking space around solid posts.
- **Right.** Compare how often the shadow turns back on itself. H3 has several long fingers of sunlight entering from opposite sides, even on the dirt. A large polygon with a stepped outside and a handful of pinholes still reads like a slab at 1×. Draw small leaf sprays with concave edges and combine them into asymmetric patches. Check the color **after** blending. A veil of warm dirt can turn the mauve shade beige.

**Grass and verge.** Look at the grass left of the visitor. A clump spans roughly 14–20 px by 8–12 px. Start with a low, stepped dark green foot. Join three to five bent, unequal blades, with a bright lime top catching the sun and a shaded side. A pair of tiny parallel rectangles loses the silhouette. Make several different clumps. Nest some in larger leafy banks with deep green pockets at post bases, roots and the edges of the frame. Tuck a few tips over the dirt, vary the verge in long stretches, and leave open lawn between groups. Check that a clump still reads at phone size.

**Fencing.** Study the post just right of the visitor. A typical post is about 14–18 px across and 32–39 px high. A warm ivory cap turns into a peach face (near `#fcb46c`) and a narrower muted side (near `#bb7363`). Give the post a stepped plum contour, a dark foot and an attached cast shadow. Run two slender brown rails with a dark underside behind the posts. Show the bays between them. Break the line with end posts, slight offsets and planted gaps. Hide a little of the base in tufts and low leaves.

Keep the provisional starting point and the tree test route clear. For new solid runs, align the foot of the fence with a blocked edge or give the rails and posts a narrow ground footprint, leaving room around the ends. Preserve accessible lanes and junctions. Draw the visitor on the correct side at the base. Label illustrative features as fictional in the notes. No grave or entrance can be located from this design.

**Shade.** Trace the shadow across the middle of H3. A narrow, dark root contact opens into irregular connected leaf masses cast down and right. Sunlight cuts into both the rim and the interior. Build a stepped silhouette with unequal lobes and cutouts. A flat oval or strip under each oak leaves the crown disconnected. Use one continuous shape across the verge and choose the shaded color from the surface beneath it.

| Surface | Sun | Shade |
| --- | --- | --- |
| Grass | `#699c36` | `#26604e` |
| Earth | `#fdb460` | `#7f686f` |

Adapt these samples to neighboring colors. A shared mask with separate grass and earth colors keeps the edge continuous. Let it cross a visible stretch of lane. Preserve dappled sun, avoid dark seams where shadows overlap, and keep the visitor's small foot contact. Include the whole shadow when testing visibility so it never pops in ahead of the tree.

## Work through a mismatch

If another pass with simple shapes still looks schematic, change methods before stopping. Author small multi-color pixel masks row by row from the enlarged study, or use the built-in image generator with just the approved fictional study for style. A useful transparent sheet brief is

> Original sunlit pixel sprites for an elevated walking game. Transparent background, generous empty gutters. Top row of four distinctly shaped fans of bent yellow-green grass with dark green feet. Middle row of three irregular low banks of clustered leaves with deep teal interiors and bright broken lime caps. Bottom row of two warm peach square wood posts with pale beveled caps, plum contours and shaded sides, and separate thin dark wooden rails. Sun from upper left. Use chunky connected steps readable beside a 32 px walker. Leave out ground, scenery, trees, text, frames, cast shadows and people.

Inspect the silhouettes at game size, then build connected runs and lighting in the renderer. Keep image loading out of collision logic.

Rebuild and compare while work is in progress. Point to a lit tuft and shaded tuft, a complete post and rail bay with a planted base, and the same shadow on both grass and dirt in the actual game captures. Check the starting screen, lane, junction and return. If the draft report lists a visible defect from the table, use it as the next repair and render again. Stop when the material differences are small at playing size. Keep the owner’s decisions separate from technical completion.
