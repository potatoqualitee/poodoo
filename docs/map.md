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
