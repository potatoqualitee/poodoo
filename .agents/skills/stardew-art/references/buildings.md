# A street that fits its residents

## Read the structure at three distances

At a glance, identify the roof and the gap in the fence. At walking distance, pick out the door, steps and public or private character of the building. At close range, discover one detail that implies use. If a siding seam competes with the door, fix the value grouping before adding another prop.

Use a ground unit T and a standing visitor of height H. Sketch a person on the doorstep first. For an original small house try an opening around 1–1¼ T wide and just above H tall with trim outside it. Let a porch lip, post or chimney break the rectangle. Check the actual rig and approach mechanics. Some reference houses compress scale for readability.

## Construction order

1. **Mark gameplay first.** Draw walkable approach, threshold, blocked base, path behind the house and any side passage. Keep the entrance aligned with the route. Decide whether the visitor walks onto the porch or activates a transition from the foot of the steps.
2. **Block a front elevation on the ground grid.** Keep eaves level, posts upright, sill heights related. Show the top of the porch as a band of ground receding up the screen. Avoid a vanishing point or a diamond floor. Give attached wings the same camera.
3. **Choose a roof silhouette.** For a front gable show a triangle over the wall, two rakes climbing to a peak and a short ridge receding up-screen. Extend both eaves back by the same screen distance. For a side gable show a broad front slope, a long horizontal ridge and slim end trim. For a low hip shorten the ridge, then run diagonal hips to the corners. Align repeated slope steps, such as two across and one up, until pitch changes intentionally.
4. **Separate roof surfaces.** Mass the planes first. Put a lighter cap on the ridge, a narrow fascia on the edge and the darkest strip directly underneath. Cast this strip onto the wall. Wrap courses around the plane, keeping their ends inside the trim. Expose less siding under a projecting awning.
5. **Cut openings into the wall.** A door reads as a tall dark recess down to a bright tread with a latch off center. A window has a darker head, cooler panes, a short reflection broken by a mullion, then a sill casting a shadow. Lift windows above floor level. Keep the door the only opening that meets the approach.
6. **Connect to the ground.** Add a narrow foundation, contact dark at each post, visible tread tops and darker risers. Pull a worn path into the steps. Fade the wall shadow near a sunny opening. Continue the path underneath movable decorations.
7. **Give the building a life.** Choose one repeated shape and one interruption. A row of screened bays with a rolled shade in just one bay says more than unrelated objects at every corner. Keep an empty pocket around the latch and in front of the steps.

## Worked study · a fictional repair cottage

Example units, separate from any map spec. Let T = 16 px and H = 30 px. Use a 7T × 6T transparent drawing (112 × 96). Pixel indices start at zero at the upper left. Pixel ranges include both ends, as in the figure study. Geometric centers and pivots use edge coordinates.

| Part | Geometry | Reason |
| --- | --- | --- |
| Roof | x4–107, y4–39, short hip ridge from (27,4) to (85,4) | A wide, low blue-green cap with room at both ends for a projecting lip |
| Wall | x8–103, y40–79 | Six units wide. A narrow shadow at y40–43 gives the roof thickness. |
| Door | x64–79, y46–79 | A 16 × 34 opening centered on x72. Leave a warm strip inside the reveal. |
| Screened work bay | x16–51, y49–69 | Two quiet panels, one raised, pale sill. Broken highlights suggest mesh. |
| Deck and steps | Deck x8–103, y80–87. Steps x56–87, y88–95. | Carry the door center through both steps. Put a coiled hose past the far post, clear of the route. |

For a simplified interaction from below, register the drawing at (0,0) in a test grid. Use columns 0–6 and rows 3–5 as a provisional solid base. Mark (4,5) as the target and (4,6) just outside the picture as a walkable approach. Its center is (72,104). Keep a visitor facing north visible here. A walkable deck would need different collision and depth masks. Never block the entire transparent roof rectangle by default.

Test three positions in a mock scene. Behind the house the actor disappears beneath roof coverage. At the approach the visitor renders in front of the steps. At a side opening the corner post can cover part of the body while the path remains passable. Record where to sort by base, split a foreground piece or fade an obstruction.

## Vary a block without losing the town

Hold story height, mullion weight, tread depth, light and paving vocabulary steady. Change two major decisions per neighbor before varying color.

| Building | Outline and opening pattern | Evidence of use |
| --- | --- | --- |
| Narrow residence | Tall front gable, recessed side door, paired front windows | An empty chair tucked against the shaded wall |
| Corner shop | Stepped parapet, broad fascia, deep awning, glazed double opening | A folding display at one end with wheels on the pavement |
| Workshop | Long shed plane, wide sliding bay, small human door | A scuffed guide rail and a single propped wheel |
| Community hall | Broad low hip, central portico, even rhythm of tall windows | A notice case catching light beside the entry |

For an upgrade preserve the path and existing landmarks unless the brief changes them. Expand a wing, add an upper opening or enclose part of a porch. Repeat an old trim motif at the junction. Compare outlines in grayscale so a recolor cannot masquerade as an upgrade.

## Inside the door

Draw a cutaway with a visible back wall, quiet floor and clearly marked exit. Carry one exterior cue inside, such as the work bay's blue-green trim on a tool cabinet. Let room size serve play. Match the exterior's direction of arrival and window logic where possible.

- Sketch an unobstructed route from the arrival point to each interactable. Test room to turn in front of a chair, drawer and counter. Keep loose rugs lower contrast than raised edges.
- Show vertical cabinet fronts and enough tabletop to support objects. Give a mug a visible top ellipse, shaded side and short contact mark. Align feet and objects to surfaces.
- Put the densest storage against a wall. Cluster items by activity. A cleared patch in front of the vise implies work. Give the middle of the floor a rest.
- Split counter fronts or tall shelving when the actor can walk behind them. Check overlap from both sides. A fake exit or unreadable return path is a higher priority fix than missing decor.
- For evening, fill the room with a cool middle value, warm a short run of floor below the lamp and let corners darken. Match the active window to the exterior variant.
