# What makes the street recognizable

Read this on every conversion. Aim for the moment a local recognizes a corner before reading its name. Borrow the economy of Stardew Valley's pixel art. Draw original Poodoo Prairie objects on the existing grid. Spend the pixels on faithful shapes, relationships and signs of use. Do not increase resolution to fit more detail.

## Refined Pass 1 benchmark

Open the following **locally and read-only** from the project root. Keep the examples private. Do not copy their media, recipes or identifying details into a new study, tracked files or external tools.

1. Open `review/main-street/index.html` offline. Select **Refined study** and compare the three daylight sprites with their source views. Toggle **Factory recipe** to see where presets lost the likeness. Judge against **Refined study**. Check how a roof break, the space below a canopy or the gap between plantings survives at native size.
2. Read `review/main-street/pass-1-refinements/notes.md` and inspect the named layers and paint roles in `review/main-street/pass-1-refinements/objects.json`. Inspect the native PNGs in `generated-assets/main-street-v01/` across dawn, day, evening and night. The gallery's refined view also shows these exports. If the gallery cannot open, match the PNGs and saved crops using `review/main-street/checkpoint.json`.
3. Use [$kaplan-art](../../kaplan-art/SKILL.md) for Liberty Rice Mill v03 and the local daylight house example. Apply [$kaplan-culture](../../kaplan-culture/SKILL.md) and [$art-restraint](../../art-restraint/SKILL.md). Keep the same pixel pitch, dark outer edges, quieter seams, grouped light and shadow, and open ground. For other subjects transfer that degree of fidelity to their own silhouettes, proportions and gaps.

The new source determines what belongs. Leave obscured details unresolved even if the benchmark depicts a possible answer. When a preset loses a defining feature, author the geometry in [editable layers](objects.md). Keep the final artwork reproducible without hand-patching exports.

These private files may be absent from another checkout. Use any available local counterparts and the written criteria above. Disclose a missing visual comparison in review notes and at handoff. Never claim a match to unseen work or substitute the factory preview as the standard.

## What to look for first

Start with a wide view, then look for the clearest close views. Match the relative sizes and gaps. Count the openings, find the first fork in a tree, compare the height of a car hood with the nearest window. Fix the large shapes before adding surface marks. Preserve an odd feature that actually belongs there, even when a tidy replacement would be easier.

For each subject record the source and time, two or three identifying features, one spatial relationship, anything obscured and the smallest correction that would improve the likeness. A plain object may need only one cue. For a block, record what sits between subjects, which side of the road they occupy and what overlaps what. Include the empty lot, patch of grass or break in the sidewalk when it explains the place.

| Subject | High-value observations at play size |
| --- | --- |
| Main Street and commercial blocks | Preserve storefront order and relative widths, shared walls, parapet steps, recessed doors, transoms, window divisions, canopy depth, awning stripes, old sign outlines, patched brick and the break for an alley. Check the frontage rhythm with all lettering hidden. Never assume a video title establishes the mapped street or compass direction. |
| Houses and yards | Match the depth of the porch, posts, actual hedge lengths and gaps, garden edges, a crooked mailbox, carport chairs, a basketball goal missing its net, a tin shed or one repair. Preserve the difference between a clipped row and several unrelated plants. A plain yard can be the identifying detail. |
| Trees and vegetation | Follow the root flare, trunk lean, height of the fork, unequal limbs, holes in the crown and any branch reaching over the road. Look for a tree growing through a fence. Keep negative space between trunks. Preserve the season visible in the source. Never paste the same round canopy at every lot line. |
| Vehicles | Check body style and era, cab and bed proportions, wheelbase, ride height, glass outline, color, a mismatched panel, trailer, boat or cargo. A small pickup and a long sedan should differ even as solid silhouettes. Record which way the vehicle faces, how far it sticks out and which post passes in front. Keep vehicles movable independently of the structure. Avoid guessing an exact model or owner. |
| Road and drainage | Match lane and verge widths, curb breaks, sidewalk endings, painted culvert mouths, shallow ditches, storm drains, faded parking lines, pothole repairs, mud tracks and differences between gravel, asphalt and grass. Keep a quiet walking surface. Place one meaningful interruption precisely. |
| Utilities and small landmarks | Count poles and compare spacing, lean, transformer side, wire sag, guy-wire sleeves, lamps, a hydrant's cap color, fence gaps, outdoor AC units, dishes and old foundations. Group wires into a few stepped lines and never let them erase the important silhouette. |
| Shops, seasons and local life | Look for a cart corral, handwritten menu board shape, faded paint beneath a newer sign, team colors, beads caught in a branch, a single leftover holiday decoration or a distinctive gathering spot. Preserve only observed or authorized cues. Keep dated and seasonal details removable. |

These are things to look for, never a prop checklist. A useful small detail changes the answer to “which one is it?” A random extra prop usually makes that answer harder.

## Street signs get their own layer

Use a separate `street-sign` object with its own post, blade, mounting hardware, orientation and ground contact. Position it relative to the curb, pole, canopy and doorway. Preserve differences between older narrow blades and newer broad ones, bends, reverse faces and fading when visible. Street signs can be turned off in the local gallery. Keep the scene recognizable with the layer off.

At native scale try a one- or two-pixel post, dark edge and restrained green blade. Use a short pale letter pattern for an oblique, distant or unreadable sign. For a clearly verified public street name that may be shown, use hand-drawn short capitals at the same pixel pitch as the scene. A 3 × 5 glyph is a useful starting point. Keep verified longer text in a separate optional inspection view if it will not fit. Never invent a street name from a blurry blade or silently choose between conflicting suffixes. A fictional example may use a clearly labeled sample name. Omit private names, plates, addresses and personal inscriptions.

## Separate observations from patterns

- **One clear frame** supports shape, color, location within the frame and a vehicle's orientation at that moment. It cannot establish who owns it, how often it is there, a tree's personal significance or a lamp that never works.
- **Successive views** help recover hidden bays, distinguish a moving car from a parked one and check whether a tree and pole line up only from one angle. Keep conflicting views and uncertain details in private notes. Resolve repeated locations before counting new assets.
- **Repeat visits, dated references or local confirmation** can support regular parking, a recurring water puddle, which business used to occupy a building, a seasonal display, a shortcut, an event route or a familiar animal. Keep historical versions and temporary states separate. A personal story or recognizable likeness still needs owner approval.
- **Future interaction and sound ideas** belong in a separate notes section. Examples include a two-finger wave, a tractor slowing traffic, a dog stopping at a particular fence, egrets behind farm equipment, frogs after rain, cicadas at dusk, gravel underfoot, distant band practice and rain on a metal carport. Mark ideas as proposals. Do not extract private audio, infer routines or invent dialogue.

## Final visual test

1. Compare each export with its own source for likeness and the refined study for finish. Check all four lights at 1× and 2× nearest-neighbor zoom. Use a 24 × 32 visitor for scale and one grid for sidewalk, post, wheel, roof and figure. Keep the elevated gameplay camera even when the camera in the source tilts.
2. Hide labels and signs. Does the shape and spacing identify this particular corner? Check one place where two objects overlap and one open area. If the result feels generic, move a post, change the roof span or re-cut the crown before adding texture.
3. Switch signs back on. Check the entry, path and figure still read. At night, keep lamps behind nearer objects but move any *illustrative* glow that disappears behind a post. Keep doors, shadows, wheel contacts and roots registered across all four lights.
4. On the second pass, correct the biggest visible loss in the recipe and recheck the result. If it already reads clearly, preserve the simpler version. Include a combined view when subjects share a frame. In the private review notes record the benchmark inspected, the strongest match, what changed or held up, and any remaining approximation or missing evidence. Do not mark the result approved.
