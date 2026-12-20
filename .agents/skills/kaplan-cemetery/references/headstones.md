# Headstones from the Holy Rosary panoramas

Each reviewed Holy Rosary stone has a close view drawn like the fairy and palette card: the real stone's silhouette, colour, finish, carvings, vases and photos in the chunky pixel style, with the directory's name and dates on its panels. The same recipe gives a small face-on marker at walking scale.

| Stage | Where | Tracked |
| --- | --- | --- |
| June 2022 panoramas, 16384 × 8192, with `holy_rosary_panos.json` | `review/kaplan-streetview/holy-rosary-panos/` | No. Private source. |
| Archived 640 × 480 views with known headings | `references/kaplan/street/` | No |
| Poses, plan, tiles, contact sheets, zooms, reviewer guide, catalog | `review/holy-rosary-headstones/` | No |
| Panorama tool | [headstone_review.py](../../../../scripts/headstone_review.py) | Yes |
| Catalog to recipes | [headstone_recipes.py](../../../../scripts/headstone_recipes.py) | Yes |
| Anonymous recipes by stone key | [holy-rosary-headstones.json](../../../../world/holy-rosary-headstones.json) | Yes |
| Renderer and carvings | [headstone-art.ts](../../../../game/src/headstone-art.ts), [headstone-motifs.ts](../../../../game/src/headstone-motifs.ts) | Yes |

Stone keys are walking pixels, `x,y`, as in [holy-rosary-scene.json](../../../../world/holy-rosary-scene.json). Local metres are `x = 18 + px / 8` east and `y = 972 - py / 8` north of the map origin in the [map notes](../../../../docs/map.md#holy-rosary).

## Pose the panoramas

The panorama file records only a position. Its centre column can point anywhere, and the recorded position can be a metre or two from the camera.

1. Run `python scripts/headstone_review.py yaw` to match each panorama against archived views of the same `pano_id` at known headings. Pass `--panos` and `--archive` when working in a worktree.
2. Check doubtful headings with `overlay N HEADING [--yaw Y]`. Magenta rings mark mapped stones at slab height and should sit on the slabs. Save the result for a panorama with no archive match, a weak match or a visible mismatch as `{"N": yaw}` in `yaw-overrides.json`.
3. Run `poses`. Points sampled inside every slab footprint within 26 m are fitted to pale pixels over offset, yaw and eye height. A fit is kept within 2.4 m, 3.5° and an eye height of 2.05–2.85 m. Otherwise the tool uses the heading with the typical offset (0.3 m east, 0.7 m south, eye 2.5 m). Expect about a metre of error, enough to pick a plot. Re-check any panorama whose overlays drift.

`--test` checks projection, rendering, the pose fit and view planning on a synthetic panorama with no private files.

## Review every stone

`tiles` gives each stone within 30 m of a panorama up to two square views. It chooses the nearest from the west and east because markers face along the slabs. Contact sheets hold four stones. Each row shows the key, the panorama, distance and compass edges, and magenta squares at the footprint corners. `zoom SHEET X Y FACTOR` re-renders a point at up to native resolution, about 45 pixels per degree. Beyond about 18 m expect silhouettes, colours and large carvings, not lettering.

Split the sheets among reviewers and keep the guide beside the sheets. Record one JSON line per stone, including hidden plots. Use this vocabulary and put everything else in `notes`:

| Field | Values |
| --- | --- |
| `confidence` | `high`, `medium`, `low`. Use `low` when another plot is equally plausible. |
| `visible` | `face`, `oblique`, `side`, `back`, `top`, `hidden`, `none` |
| `tomb` | `slab`, `ledger`, `double-slab`, `flush`, `curb`, `vault`, `none` |
| `marker` | `tablet`, `serpentine`, `round`, `segment`, `peak`, `gothic`, `heart`, `double-heart`, `cross`, `cross-top`, `celtic`, `slant`, `bevel`, `pillow`, `flat`, `book`, `double`, `wave`, `teardrop`, `oval`, `obelisk`, `column`, `statue`, `custom`, `none` |
| colours | `concrete`, `white`, `light-gray`, `gray`, `blue-gray`, `dark-gray`, `black`, `pink`, `red`, `mahogany`, `brown`, `tan`, `bronze` for `stone`, `tombStone`, `baseStone`, `vaseStone` |
| `finish`, `base` | `rough` (rock-pitched), `polished`, `sawn`, `weathered`; base also `none` |
| `end`, `faces` | where the marker stands and where its face points: `E`, `W`, `N`, `S` |
| `width`, `height` | `narrow`/`low`, `medium`, `wide`/`tall` against a 0.9 m by 0.7 m headstone |
| `panels`, `photo` | name panels 1–3; porcelain photos `none`, `one`, `two` |
| `motifs` | `{"m": carving, "at": place}` using the names in [headstone-motifs.ts](../../../../game/src/headstone-motifs.ts), placed `top`, `center`, `left`, `right`, `top-left`, `top-right`, `bottom`, `border` or `both` |
| `vases`, `flowers`, `lettering`, `extras` | `left`, `right`, `both`, `center`; flower colours; `dark`, `light`, `gold`; statues, iron cross, flag, solar light, lantern, wreath, brick, pinwheel, figurine, planter, bench and the like |

The catalog can hold a certain surname and notes. Both stay in `review/`. Never upload a sheet, crop or note, and never put a reviewed surname, epitaph or personal detail into a recipe.

## Turn the catalog into recipes

Run `python scripts/headstone_recipes.py`. It keeps the best `high` or `medium` line for each mapped key and only controlled vocabulary. It drops `low` lines and lines whose notes suspect a duplicate, so a neighbour's stone is not attributed to someone else. Note a suspected duplicate in `notes` with the word *duplicate*, and an uncertain plot as *may be one plot off*. When a reviewer finds a panorama's brackets off, record it in `review/holy-rosary-headstones/pose-checks.json` as `{"36": {"offset": "...", "corrected": ["B08"]}}`. Lines from that panorama are then kept only from the batches that corrected for it, or when their notes say the plot was triangulated or corrected for the offset. Add `"beyond": 18` when only far views are off, or `"looking": "E"` when only views looking east are off; the converter reads each view's distance and direction from `plan.json`. A cross carving recorded at the top or centre of a cross-shaped stone is the stone itself and is not drawn twice. Stones with a hand-drawn inscription keep their own artwork. `--test` checks the filter on synthetic lines.

Two recurring Holy Rosary designs are recognised from the notes and saved as vocabulary only:

- **Companion monument.** Two name tablets flank a narrower, taller centre column that often holds flowers. It is common on family plots. A tablet, double, segment or round marker whose notes mention a centre column, post or raised centre becomes `companion` with two panels.
- **Cross medallion.** A white Latin cross with a round rosette or medallion at the crossing gets the `rosette` carving `at` the `crossing`; a cross-topped tablet gets it in the `center`. A carving recorded in the centre of a cross, such as a corpus, moves to the crossing, and the medallion is skipped when that spot is taken.
- **Barrel and coffin lids.** A sentence that describes the plot's own slab as barrel-topped, loaf-shaped or coped gives `tomb` `barrel`; a coffin-lid, hipped or chamfered slab gives `coffin`. Both draw end-on, with grass past the shoulders. Sentences that point at a neighbour are skipped.

- **Stepped base.** A note such as *two-step* or *three-tier* base gives `steps` 2 or 3, drawn as tiers that widen toward the ground. Steps that describe the slab, ledger or platform under the plot are left out.
- **Shared monument.** One wide companion or double monument can cover two mapped plots. When a note says a plot is the north or south half of a companion, double or monument with another key, or the *same monument* as another key, and both keys draw the same shape, each recipe names the other in `shared`. Both cards show the monument; the walk draws its marker once, on the seam.

When a new design keeps recurring in notes, add a shape or glyph for it and a rule here instead of drawing it once.

## Grave photo review

Use only locally supplied photos. Never fetch Find a Grave pages or photos
automatically. Keep images, sheets, names, notes, identifiers and links private.
When photos show different monuments, leave the identification unresolved.

Record the visible appearance in the same controlled vocabulary in the private
`catalog-findagrave/` folder beside the panorama catalog. At equal confidence a
close photo wins for appearance. Only the panorama review can establish the end
of the slab or a shared monument. Keep hand-drawn inscriptions intact.

Run `python scripts/headstone_recipes.py --test` before rebuilding. The panorama
recipes stay in `world/holy-rosary-headstones.json`. The renderer alone applies
`world/holy-rosary-marker-details.json`. A detail on a row estimate with no mapped slab
shows no stone, because a photo cannot place one. Check that regenerating the directory
preserves every placement and source link before publishing.

The catalog's `surname` also matches later Find a Grave burials to their stone, by family name only, when the run of `scripts/findagrave.py` finds the private catalog. The rules are in the [memorials guide](../../../../docs/memorials.md#find-a-grave-memorials). The surname itself stays out of tracked files: the card shows the Find a Grave name.

Name and date lettering comes from the existing directory at draw time. A stone recorded with two panels and one directory name leaves the second panel blank. Never fill it from a guess, an obituary or a photo.

## Draw and check

- The close view is 240 × 170, the fairy and palette card's grid. A wide stone fills most of the card above a strip of its tomb, as on that card. Medium and narrow markers draw smaller and low ones shorter, so a small block on a long slab leaves the slab showing as in the grave photos. A carving on a separate vase block or plaque is not the marker's. A granite `ledger` gets a rock-pitched front edge, and a box `vault` fills the foot with a capped, mottled front. Rock-pitched stones get a clumped light and shadow margin around a polished face. Weathered concrete and marble get a few round lichen patches, gathered low and toward the edges, and short rain streaks under each top edge, with no polished reflection. Polished faces get one broad reflection. Black and dark granite carvings are frosted pale, and light-stone carvings are cut dark with a sunlit lower lip.
- Carvings are character grids. Use `#` for a cut, `+` for a fill, `-` for frost, `o` for gold, and `r`, `g`, `b` for colour. Small glyphs draw at double size when the face has room. When a stone shows something with no glyph, add one and render it on grey and black stone. An unlisted carving draws a plain star rather than an invented figure.
- Walking markers are face-on silhouettes 7 to 11 pixels wide in the recipe's stone colours, standing at the recorded end of the slab. This follows the fairy and palette slant.
- Compare a sample of cards with their zooms at equal display size: silhouette, proportions, carving placement, base, vases and photo count. Then compare with the fairy and palette card and [Liberty Rice Mill](../../../../game/public/art/liberty-rice-mill.png) for line weight and palette. Fix the shared shape or glyph rather than one card.
