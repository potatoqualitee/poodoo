# Kaplan map notes

The source is [kaplan-2km.json](../kaplan-2km.json), supplied with the project. Its metadata identifies Overture release `2026-12-16.0`. It is a custom JSON export in local metres. Feeding its coordinates to a longitude/latitude GeoJSON reader would misplace every feature.

| Source layer | Records | Browser preview |
| --- | ---: | --- |
| Roads | 656 | Centre lines with recorded or estimated widths |
| Buildings | 2,000 | Footprints, clipped at the map edge |
| Land use | 14 | Holy Rosary Cemetery boundary only |
| Places | 223 | Excluded |
| Water | 0 | No features in this extract |

The counts describe the file. The round building count is worth checking for an export limit before treating coverage as complete. An empty water layer does not establish that the area has no drainage channels.

## Coordinates and reproducibility

The origin is 30.003188° N, 92.286015° W. X increases east, Y increases north. Both axes run from −1,000 to +1,000 metres. The preview places the northwest corner at (0, 0) and uses `screenX = x - min_x` and `screenY = max_y - y` before camera scaling. It keeps distances in metres with no walking compression.

`npm run map` runs [pipeline/map.py](../pipeline/map.py). It validates the units, axes, layer counts, bounds, geometry and cemetery selection. It writes the following local outputs only when their contents change.

- `game/public/generated/kaplan.json` contains the geometry used by Phaser. No photos, named place records or family stories enter this file.
- `world/generated/summary.json` records the release, input SHA-256, bounds, counts and source cemetery polygon for comparison.

The supplied source SHA-256 is `30d2157944207720e7d63e47b5fc7d490710c7cb1b8d2becd4781f9bfed3dded`. Keep corrections separate from this file and version them by source feature ID. Review the pinned test expectations when intentionally replacing an extract.

## Holy Rosary

The land-use feature `9583e8e6-7d69-34a8-ae56-25f078145e97` defines the boundary. Its bounding rectangle spans about 340 × 225 metres. Its reported polygon area is about 6.62 hectares. The separate place pin and church record serve different purposes.

The extract shows three unnamed service-road segments within the grounds, near American Legion Road, Louis Street and Veterans Drive. Their recorded widths are estimates. Check gates, access and connections against authorized references before defining a walking route.

**No individual graves, plot numbers or burial names are mapped in this extract.** The orange shapes are building footprints. Do not assign names or memorials from their positions.

## Sources and sharing

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://docs.overturemaps.org/attribution/). Overture lists its [transportation](https://docs.overturemaps.org/guides/transportation/), [buildings](https://docs.overturemaps.org/guides/buildings/) and [base](https://docs.overturemaps.org/guides/base/) themes under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The [places theme](https://docs.overturemaps.org/guides/places/) has separate source terms.

This local export omits the per-feature upstream source lists. The public preview provides [credits for the mapped themes](https://poodoo-9ar.pages.dev/generated/credits.txt) and a [download of the transformed database](https://poodoo-9ar.pages.dev/generated/kaplan.json). Check the [release](https://docs.overturemaps.org/blog/2026/12/16/release-notes/) and update notices when changing sources or layers. Keep personal references and private overlays separate.
