# Kaplan · Private reference library

Open [index.html](index.html) directly in a browser. Select a building, look at its north-up footprint over the aerial and compare possible views from the street. The map uses the same metre grid as the game. A building may be a shed, shop or other structure. A sight line cannot establish an address, entrance or use.

| Folder | Contents |
| --- | --- |
| `buildings/<shelf>/<key>/` | One record per map footprint and an aerial where one exists. The shelf is the first character of the eight-character key. The record retains the full source ID. |
| `street/2026-12/<group>/` | Each photograph once, beside its original JSON with capture month, camera, attribution and checksum. The group is the first four characters of the photo ID. December is the archive date. |
| `catalog/` | Map, buildings, all street views including those without a target, coverage and file checksums. Image paths are relative to this library. |
| `work/<key>/` | Optional space for your notes, selected views and house recipes. Create it when needed. The builder leaves it alone. |

Keep edits in work. Use the full map ID across versions. The map indicates candidates only. Check more than one view before deciding which facade belongs to a footprint. The angle offset is clockwise from the camera heading. Trees, image dates and mapping gaps can change what is visible.

Run `npm run references` from the repository root to reproduce the library from your local sources. Keep originals, checksums and the acquisition ledger intact. Never publish this directory. The photo collection and private decisions stay outside Git and the game.

Map © OpenStreetMap contributors and Overture Maps Foundation. Aerials from USGS NAIP. Street photographs retain their original Google attribution and metadata.
