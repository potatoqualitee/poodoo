# Poodoo Prairie translation

Apply [$kaplan-culture](../../kaplan-culture/SKILL.md) before choosing subjects and again at review. Its Kaplan rules govern local scenery, seasons, food, language, churches and memorials throughout the drawing guides.

For a home or neighborhood use [$kaplan-houses](../../kaplan-houses/SKILL.md) to choose the building and lot before applying the drawing examples. Check the street again with the finished houses side by side.

Use the repository's `$kaplan-art` workflow and [Liberty Rice Mill v03 visual standard](../../kaplan-art/references/style.md). Use the three-house example for daylight and the overhead gameplay camera for walking. Read the current `art-direction/character-rules.json` and `art-direction/palette.json` in the project root. Prefer updated project decisions over the draft snapshot here.

## Scale and assembly

| Setting | Draft for this project | Consequence |
| --- | --- | --- |
| Walking frame | 24 × 32, bottom center | In edge coordinates use (12,32), between columns 11 and 12, just below row 31. Keep this origin even on a lifted step. |
| Directions | south, west, east, north | Four frames per direction. If packed in that order as rows with no gutters, one sheet per layer is 96 × 128. Confirm loader and padding before export. |
| Back to front | body, shoes, bottoms, top, face, hair, glasses, hat | Fit every layer to the same untrimmed cell. Use direction-specific masks where hair, arms or a brim overlap. |
| Portrait | 128 × 128 | Draw a separate bust. Start with a 64-square composition study if useful. Refine the chosen large shapes on one consistent grid. Keep any full illustration separate. |
| Walking ground | [H2 uses two metres per tile](../../../../docs/map.md#holy-rosary-walking-grid) | The grid records lane centrelines. Choose the visible lane width and pixel scale against the visitor. A centreline alone cannot establish clearance or an entrance. |

Start by centering a 14–16 px wide core. Spend the spare columns on a sleeve swing, wide stance, different builds or a carried object. A 24 px cell need not fill a 24 px passage. Check actual foot clearance when a collision model exists.

## Use the nine draft colors as anchors

These are roles to try, not a closed palette. Preserve local complexion, hair and material differences. Add intermediate colors as needed and record proposed additions with the candidate.

| From the draft | Try it here |
| --- | --- |
| night `#101534`, cypress `#244846` | Deepest occlusion and cool plant shade. Separate a dark jacket from a hedge with a lighter shoulder or a quieter hedge. |
| blueHour `#153BA0`, cloudShadow `#54529B` | Distant cool planes or dusk reflections. Full blue can overpower small eyes or seams. |
| grass `#789E50`, rust `#B27750` | Anchor vegetation and earth or weathered metal. Check their boundary in grayscale before relying on hue. |
| sunset `#F08456`, firefly `#FFCD60`, rice `#FFEFA9` | Step from orange light to gold to a tiny pale core. Reserve the brightest pair for selected lights and trim. |

Use the [approved H3 lane study](../../../../art-direction/h3-lane-v03/README.md) and [mill social card and walking scene guide](../../kaplan-art/references/style.md#bring-the-mill-into-a-walking-scene). Test the same anonymous visitor against foliage and a sunlit patch. Keep the feet and the walking strip readable at 1× while carrying warm light and cool shadows through the whole scene. The two art-direction JSON files remain drafts.

For a fictional street study try a shallow porch, raised sill, screened opening, drainage edge or metal awning as design options. Identify imagined details. For an actual property use only authorized evidence. Record an obscured feature as unknown and keep any study of it separate. Never infer burial locations, a family connection or a historical claim.

## Private workflow

Keep references and derivatives local. Do not send personal material to an art provider. For external concept work use only authorized nonpersonal inputs. Leave missing likenesses unresolved. Use anonymous invented subjects when the task allows. Make no changes to the supplied cover, extract or approvals.

Keep versioned candidates and source references in `generated-assets/`, comparison notes in `review/` via `$kaplan-review` and approved work read-only. Keep private details out of tracked files, logs, network requests and browser builds. Record results with a non-identifying local ID. An art review does not itself approve a likeness, a location, a memory or publication.
