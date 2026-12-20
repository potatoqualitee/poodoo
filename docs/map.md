# Kaplan map notes

The map combines the original [kaplan-2km.json](../kaplan-2km.json) with an [800 m western strip](../world/kaplan-west.json). Both use Overture release `2026-12-16.0`. The table counts the combined layers. The rectangular extent describes coverage, not municipal limits.

| Source layer | Records | Browser preview |
| --- | ---: | --- |
| Roads | 739 | Centre lines with recorded or estimated widths |
| Buildings | 2,267 | Footprints, clipped at the map edge |
| Land use | 14 | Holy Rosary Cemetery boundary only |
| Places | 223 | Excluded |
| Water | 0 | No features in this extract |

The original has 656 roads and exactly 2,000 buildings. Coverage may be incomplete. The west strip adds roads and buildings only. An empty water layer does not establish that the area has no drainage channels.

The extension uses [Overture GeoParquet](https://docs.overturemaps.org/getting-data/) road segments and buildings. Project to local metres using 96,482.85 m per degree longitude and 110,852.73 m per degree latitude relative to the origin. Clip roads at the outer edge. Match by source ID and keep the original points for all 12 roads crossing the old edge. Seven shared buildings already have complete footprints. Width estimates in metres follow the original classes (primary 11, tertiary 8, residential 7, service 4, unknown 6).

## Coordinates and reproducibility

The origin is 30.003188° N, 92.286015° W. X increases east from −1,800 to +1,000 metres. Y increases north from −1,000 to +1,000 metres. The preview places the northwest corner at (0, 0) and uses `screenX = x - min_x` and `screenY = max_y - y` before camera scaling. It keeps distances in metres with no walking compression.

`npm run map` runs [pipeline/map.py](../pipeline/map.py). It validates the units, axes, layer counts, bounds, geometry and cemetery selection. It writes the following local outputs only when their contents change.

- `game/public/generated/kaplan.json` contains the geometry used by Phaser. No photos, named place records or family stories enter this file.
- `world/generated/summary.json` records the release, original and combined SHA-256, bounds, counts and source cemetery polygon.
- `world/generated/placement.json` retains road names and stable feature IDs for local placement. The combined hash covers the original bytes followed by the extension bytes.

The supplied source SHA-256 is `30d2157944207720e7d63e47b5fc7d490710c7cb1b8d2becd4781f9bfed3dded`. Keep corrections separate from this file and version them by source feature ID. Review the pinned test expectations when intentionally replacing an extract.

## Holy Rosary

The land-use feature `9583e8e6-7d69-34a8-ae56-25f078145e97` defines the boundary. Its bounding rectangle spans about 340 × 225 metres. Its reported polygon area is about 6.62 hectares. The separate place pin and church record serve different purposes.

The extract shows three unnamed service-road segments within the grounds, near American Legion Road, Louis Street and Veterans Drive. Their recorded widths are estimates. Check gates, access and connections against authorized references before defining a walking route.

**No individual graves, plot numbers or burial names are mapped in this extract.** The orange shapes are building footprints. Do not assign names or memorials from their positions.

## Sources and sharing

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://docs.overturemaps.org/attribution/). Overture lists its [transportation](https://docs.overturemaps.org/guides/transportation/), [buildings](https://docs.overturemaps.org/guides/buildings/) and [base](https://docs.overturemaps.org/guides/base/) themes under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The [places theme](https://docs.overturemaps.org/guides/places/) has separate source terms.

This local export omits the per-feature upstream source lists. The public preview provides [credits for the mapped themes](https://poodoo-9ar.pages.dev/generated/credits.txt) and a [download of the transformed database](https://poodoo-9ar.pages.dev/generated/kaplan.json). Check the [release](https://docs.overturemaps.org/blog/2026/12/16/release-notes/) and update notices when changing sources or layers. Keep personal references and private overlays separate.

## Holy Rosary walking grid

Run `npm run tiles` to compile the source map and [H1 overlay](../world/holy-rosary-h1.json) into `world/generated/holy-rosary-tiles.json`. Each tile spans two metres. The northwest grid point is in local metres, with columns increasing east and rows increasing south.

Read each layer as `[row][column]`. A value of 1 marks cemetery ground in `terrain`, a mapped lane centreline in `paths` or a mapped building footprint in `obstacles`. The spawn and junction coordinates use `[column, row]`. The compiler fills gaps at diagonal steps so the visitor can reach each junction using four directions.

The spawn is provisional. The walking view uses the terrain and obstacle layers for collision. The grid describes mapped geometry. Physical clearance, access and grave locations remain unverified.

### Holy Rosary detail and visual alignment

[The detail overlay](../world/holy-rosary-detail.json) uses local metres north up.
Blocks, sparse areas and roofs use west, south, east, north bounds. Walks and
connecting road segments use endpoint pairs. The walking grid still supplies the
boundary, service lanes, mapped obstacles and provisional start.

For an offline comparison, save the [USGS NAIP export](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=-92.286015,30.00977331,-92.28207648,30.01211877&bboxSR=4326&imageSR=4326&size=1140,780&format=jpg&adjustAspectRatio=false&f=image)
as `review/site.jpg`. Run `node scripts/cemetery-alignment.mjs` after building the
map and open `review/holy-rosary.html`. The 1140 × 780 export spans x = 0–380,
y = 730–990. Divide image pixels by three, then subtract the vertical result from
990. This is display sampling. Acquisition date and absolute accuracy are unknown.
Check the west loop bends, central intersections and eastern return independently.
The western middle junction and eastern return show small local offsets. Keep the
original lane geometry. The main road and northeast connector are simplified
for walking. June 2022 street views support low, raised slabs and varied stone
brightness. No source photography is bundled.

The [published scene](../world/holy-rosary-scene.json) stores anonymous drawing
geometry for both the map and walking view. Each stone has a centre x and y,
length and width in walking pixels from the grid's northwest corner, clockwise
angle from east, median grayscale and optional visual details. Heights use
metres. Cross and foundation coordinates use local east and north in metres.
Grass, highlights and shadows can bias the estimated shade. Building finishes
are illustrative. The scene cannot establish a plot identity, grave count,
material or inscription.

### Imagery corrections

[`world/holy-rosary-corrections.json`](../world/holy-rosary-corrections.json)
layers anonymous geometry over the published scene. The game drops scene stones
inside each `replace` area, except the listed `keep` keys, then adds the
correction `stones` (walking pixels, same row format), `walks`, `trees` and
`strips` (local metres). The `sources` entry records both dates. The USGS NAIP
tile was captured on 2023-05-26 and downloaded on 2026-12-19. Of the 96 local
street panoramas downloaded on 2026-12-19, 93 were photographed in June 2022.
The three photographed in January 2025 lie outside the grounds. A download date
says nothing about when the ground looked that way. Some June 2022 frames carry
a later Google copyright year in the image; the capture metadata still dates the
photograph.

- **Northeast block.** Six north–south concrete walks and a front walk follow the
  aerial. Each bay holds two rows of graves with feet toward the walks and
  uprights back to back on the bay centre line, as panoramas 01, 02, 03 and 31
  show. Unverified graves default to a plain tablet. Marker `1660,481` keeps its
  key and custom headstone. `headstones.moved` maps rebuilt keys to the old
  reviewed keys. Of 47 matches, 46 are within 1 m. The exception is the
  front row at `1573,500`. Its old footprint crossed the walk at x 1577.
  The only west-end double in the same bay on that row is `1559,500`, 1.75 m
  west, with matching purple flowers. This is a marker estimate. The burial
  remains a surname-only match. Four recipes still have no clear replacement
  (`1500,331`, `1512,306`, `1516,109` and `1536,214`).
  Rebuilt uprights follow the bay geometry. Centered markers stay centered,
  and reviewed flat slabs take precedence over provisional uprights.
- **Trees.** Only the east-edge canopies inside the boundary remain. The aerial
  shows no tree within the developed grounds. The former spawn tree and the
  fictional fences crossed grave rows, which panoramas 12 and 13 show as open
  lawn and graves.
- **Northwest strips.** Three foundation strips west of the nine already mapped
  appear in the 2023 aerial. Panorama 66 shows them absent or shorter in June
  2022.
- **East column.** Five plain slabs east of the last mapped column of the east
  block, from the aerial.
- **Narrow walks in the older blocks.** Fifty 0.8 m concrete walks run north–south
  between the double grave rows of the six western and eastern blocks, every
  7.6–7.75 m, or 7.4–8.25 m in the east block north of the lane. Their centre
  lines are fitted to the concrete in the aerial (see the straightened rows
  below), and panorama 13 shows them between the rows. They stop at mapped
  roofs. The east section between Irving and the east lane keeps its single central walk, plus a
  short stub north of it. The detail walk on the east block's centre moves from
  286 m to 284.8 m east, the aerial's centre line, off a column of stones.
- **Central walk south of the cross.** Panorama 47 shows the central walk
  continuing south at about 222 m east to the lane. The aligned footprints
  now clear this walk and its southern continuation described below. The
  east–west aisle near 853 m north beside the walkway cross is curb-lined grass
  in panorama 16 and stays lawn.
- **Gaps, lawn and walk crossings.** `added` records 107 plain slabs where the
  aerial shows pale east–west slabs in gaps of the older blocks. `omit` drops
  15 unnamed scene stones whose footprints are open lawn in the aerial. Plain
  unnamed stones that reached at least 0.4 m into a narrow walk move east or
  west, at most 1 m, where they fit (19); the rest straddled walk concrete the
  aerial shows clear and are dropped (80). Named stones, reviewed headstones,
  stones with a laser-survey height and stones the private headstone review
  matched to a visible marker were kept for review; the straightened rows below
  now move every one of them off the narrow walks. A later Find a Grave row
  estimate can still point to a removed slab. The directory and arrival view
  identify those stops as row estimates without an individual mapped stone.
- **Straightened rows.** The older blocks were drawn from individual slab
  estimates, which left each stone up to about half a metre off its neighbours.
  [`holy-rosary-alignment.json`](../world/holy-rosary-alignment.json) redraws
  2,898 of them on the grid the 2023 aerial shows, block by block:
  1. *Walks.* In each block of narrow walks, a low-percentile column profile of
     the aerial shows the concrete as a bright plateau. One regular comb per
     block fits it with a pitch of about 7.63 m (25 ft); the irregular east
     block north of the lane is fitted walk by walk. The walks are redrawn on
     those centre lines, north–south on whole walking pixels. The aerial
     suggests leans under 1°, within the scatter of the same fit on the roads,
     so rows stay square.
  2. *Columns.* Each bay holds two columns. The aerial's shadow lines and the
     stones' own end positions agree within about 0.15 m: the west column
     starts about 1.3 m east of its walk's centre line, and the two columns
     meet back to back about 0.2 m east of the bay centre. Each column gets one length (2.5–3 m)
     and one centre line. Stones under about 70% of the column length keep
     their length and stand against the back-to-back line. The three central
     blocks have single columns on a comb of about 3.9 m either side of the
     222 m walk.
  3. *Rows.* Stones in a column sit on a 1.52 m (5 ft) row pitch with a phase
     fitted per block, which drifts by up to about 0.9 m across a block as the
     aerial's rows do. The two northern central blocks share one row grid each,
     so rows line up across their columns as the aerial shows. In the southern
     central block only the regular east half does; its west half holds family
     tombs of mixed sizes, and the aerial shows no common rows there. Row
     order is preserved, each stone takes the nearest free row, and a slab too
     wide for its row is narrowed to keep a 0.25 m gap. Angles become 0.
  4. *Limits.* Most moves stay within 1 m (median 0.28 m, 90% under 0.8 m).
     Where the evidence is doubtful, alignment wins. A stone whose estimate overlapped a neighbour
     or sat on walk concrete the aerial shows clear takes the nearest free row
     up to 2 m away, or 3 m for one on a walk. Ten stones with no free row
     keep their estimated place. A private list under `review/` records every
     move over 1 m and every stone held.
  5. *Northeast block.* The rebuilt block already stands on straight columns.
     One run of nine stones in column x 1657, from key `1657,408` south to
     `1657,503` and including marker `1660,481`, sat about half a row north of
     the stones back to back with it, so the aerial's stone tops fell between
     them. A grass bed to the north and the 2 m walk to the south leave room
     for nine rows at about 1.45 m. The run is redrawn evenly between them,
     0.1–0.6 m south, on the rows of the column back to back with it, and
     `1660,481` also moves 3 px west onto the column line. The rest of the
     block is unchanged.
  6. *Small slabs by the street.* The row of small slabs along the west side
     of the central street is one straight line in the aerial and the June
     2022 panoramas. Below the gap in that row, at about key `1313,806`, the
     line sits about 0.4 m further east. The small slabs there are drawn on
     that line, x 1313.
  7. *South-east corner.* South of the east–west walk at y 1440, the
     aerial shows the 222 m walk running on to the grass at y 1652. It is
     drawn there now. Its columns narrow toward the east lane, so the
     single 3.9 m comb no longer fits. The columns follow the aerial's own
     lines at x 1601, 1663, 1692, 1807 and 1831; the last moves 1.6 m west
     off the grass. Nine stones whose estimates sat on the walk take the
     nearest free row in the column either side, about 4 m away. Which
     side is the closest fit, not a reading. Every stone that kept an
     estimated tilt is now square.

  A straightened stone keeps its key, the walking-pixel centre it had in the
  scene or corrections. Names, newspapers, reviewed headstones, laser heights,
  inscriptions, `#holy-rosary/KEY` links and correction reports all use that
  key. The walk draws the stone at its aligned place, and search, walking,
  arrival and the memorial card look up where the key is drawn. Local survey
  drafts use it too, for every draft stone whose key it lists, so the
  development walk keeps stones off the narrow walks as the release does.

  The orange service lanes are an illustrated verge around 2 m centre cells.
  The verge stops 2 px beside each stone and 6 px above and below it, and fills
  gaps of up to 5 m within a stone column unless a lane centre crosses the gap,
  so a column beside a lane keeps a straight lawn edge.

The walk does not draw the board fence with brick pillars beside the main road
north of the west lane (panoramas 04 and 05). It lies outside the walkable
grounds, where the walk draws no field or road. The paved lane that turns south
along the east boundary is also left out.

The [walking landmarks](../world/holy-rosary-landmarks.json) use east and north
in local metres. The ditch uses start east, north and end east. June 2022
Google Street View angles and aerial features guide the flag, sign groups,
paired monument, drainage and crosses. These are approximate anchors. The
section boards omit lettering. The hall's east-facing entrances appear on
the screen-facing wall to keep them visible. The northern terrace and the
smaller mausoleum each have a pale figure. Robe details, vault divisions and
flower groupings are illustrative. No individual burial is identified.

### Interior height estimates

The [relief file](../world/holy-rosary-relief.json) pairs walking pixel centres
with estimated slab heights in centimetres. A fourth number gives the extra
rise of a narrow group of returns at the west (negative) or east (positive)
end. Render these as plain raised edges. Their shapes and any symbols remain
unresolved. Street observations take priority. Neither source changes collision
geometry or the grid.

The [USGS Bayou Nezpique survey](https://www.fisheries.noaa.gov/inport/item/60158)
predates the street views. Use the April 2018 block 6 COPC tiles 15RWP6820
and 15RWP6920 from NOAA in NAD83(2011) / UTM zone 15N. With NumPy, SciPy,
laspy, lazrs and pyproj installed, run `python scripts/measure-memorials.py --test`
then `python scripts/measure-memorials.py path/to/6820.copc.laz path/to/6920.copc.laz`.
The script writes `review/holy-rosary-relief.json`. Check the candidate against
the aerial rows before replacing the published file.

Local shifts align groups of footprints with raised surfaces. The estimator
requires a level top sampled on both halves, lower edges and a consistent
nearby ground level. It supplied 1,217 additional estimates. On 110 overlapping
stones, the median absolute difference from photo estimates was 12 cm and the
90th percentile was 29 cm. Both measurements can be biased by neighbouring
stones, ground slope, shadows, alignment and changes between surveys. This
comparison measures agreement between methods, without ground truth.

### Individual surface review (local only)

Use the same USGS export extent with size=3040,2080 as `review/site8.jpg`.
The finer sampling grid does not establish native resolution. With NumPy and
opencv-python-headless installed, run `python scripts/detect-slabs.py`, then
`node scripts/review-slabs.mjs`. Open `review/slabs.html` beside the game.
Restart `npm run dev` after regenerating. When `review/slabs.json` exists the
development server uses its estimates. Production, preview and fresh checkouts
use the published scene. Keep raw estimates and imagery in ignored review storage.

Each record gives centre east and north in metres, length and width in metres,
clockwise degrees from east, median grayscale and a contrast score. This score
is a heuristic, not a probability. The detector searches the twelve outlined
areas and fits rectangular templates to local edges. It favours east–west slabs.
Long north–south paths cause false detections, so those candidates remain amber.
Automatic candidates need a score of at least 32 to reach the walking layout.
Separately reviewed additions also undergo the same clearance checks.
Adjacent slabs can merge or split, and dark or obscured
surfaces may be missed. Neither measurements nor counts establish burials.

### Street observations and walking clearance

The local pass starts with the aerial centres. Compare each visible row,
its gaps and its neighbours in the June 2022 Google Street View frames.
Record a pick in `review/survey/picks.json` with a local view ID, the first
six fields of the aerial record as `rect`, the face midpoint `u` and visible
face height `rise` in pixels. An optional `marker` (tablet, slant, arch, double
or cross) has a separate pixel rise `cap`. The observed end, dark stone and
flower colour can be recorded separately. Keep the survey and local catalogue
private. Run `python scripts/street-forms.py --test` for synthetic checks.

With the survey and `references/kaplan/catalog/views.json` installed, run
`python scripts/street-forms.py`. It projects each rotated face into a level
640 × 480 view, fitting a bounded correction from other picks in the frame.
It sets aside offsets above 0.78 m after fitting or 2.1 m before fitting.
Those are lateral consistency checks. They cannot establish an absolute
position or distinguish all the rows in a line of sight. Estimated height
uses visible pixels times forward distance divided by focal length. A spread
over 0.24 m between estimates holds the match for review. Where only flowers
are visible, intersect rays to the same bouquet from different stations and
leave base height unknown. For upright markers along a concrete strip, record
the small plinth with `standing` enabled. Only the marker base blocks movement.
Imagery dates, shadows and occlusion limit accuracy.

The script writes `review/street-forms.json` keyed by exact local east and
north, `review/street-edits.json` for footprint corrections and the landmark,
and `review/survey/unresolved.json` for rejected observations. Restart the
development server after changes. Unknown heights use a two-pixel rise.
Run `node scripts/check-cemetery-walk.mjs --review` to refresh the scene PNG,
the comparison in `review/street-forms.html` and the candidate geometry in
`review/holy-rosary-scene.json`. The comparison includes matches excluded from
play by the clearance checks. The candidate contains only playable geometry.
After reviewing and approving a release, copy the candidate into `world/`
under the same filename. A routine build never reads the local survey.

Tap a spot in the walking view to route within the visible area. The 20 and
30 metre views search the 40 metre walking area, leaving room to detour. A
blocked tap can resolve to a nearby reachable spot. Directional input cancels
the route.
Run `node scripts/check-cemetery-walk.mjs` to flood
from spawn using the same two-pixel steps. Check for an open point within each
slab's bounds expanded by six pixels per side, blocked centres and reachable
lane cells and junctions. This checks game traversal only. A long route may
require several taps.
