# Kaplan building reference data

`kaplan-all-buildings-aerial.zip` contains footprint and road-facing data for 2,000 buildings and 656 roads, with one 512 × 512 overhead crop per building. The archive includes its data dictionary and coordinate notes.

- **Coverage:** the 2 km × 2 km Kaplan slice represented by the repository's `kaplan-2km.json`.
- **Coordinates:** local metres, with X east, Y north and Z up. The archive documents its town origin and field definitions.
- **Imagery:** USGS National Map NAIP aerial imagery, identified in the archive as public domain. Source service: [USGS NAIP ImageServer](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer).
- **Limits:** road-facing direction is estimated from nearest-road geometry. The archive notes that the nearest road may be a drive or alley and recommends checking the image. Trees can obscure roofs.

This is reference material for local design and modeling work. Verify locations against the image and map before using a footprint or orientation in a game asset.

The [offline building atlas](../../docs/references.md) aligns the extracted crops to the combined city map and indexes local street photos separately. Keep the extracted sources and generated library out of Git.
