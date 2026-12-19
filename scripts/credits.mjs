import { readFileSync, writeFileSync } from 'node:fs';

const report = JSON.parse(readFileSync('world/generated/summary.json', 'utf8'));
const licenses = [
  ['Phaser', 'phaser/LICENSE.md'],
  ['EventEmitter3', 'eventemitter3/LICENSE'],
  ['Jersey 10', '@fontsource/jersey-10/LICENSE'],
];

const attribution = `Poodoo Prairie — Kaplan, Louisiana

Map data © OpenStreetMap contributors, Overture Maps Foundation
https://www.openstreetmap.org/copyright
https://docs.overturemaps.org/attribution/

This map uses Overture Maps release ${report.release}. The road lines,
building footprints and cemetery boundary were selected and converted to
local coordinates measured in metres from the northwest corner of the map.
The resulting database is available under the Open Database License 1.0.
https://opendatacommons.org/licenses/odbl/1-0/
Download the complete map database using "Map data" in the map view.

Additional sources listed for these Overture themes include TomTom for
transportation, Daylight Map Distribution for base data, Microsoft Global
ML Building Footprints (ODbL), USGS 3D Elevation Program, Esri Community
Maps contributors and Google Open Buildings (CC BY 4.0). The extract
does not identify the individual contributor for each geometry.
https://creativecommons.org/licenses/by/4.0/

The Holy Rosary walk is an artistic reconstruction. Visual references include
USGS NAIP aerial imagery, Google Street View (June 2022) and USGS Bayou Nezpique
lidar (April 2018), distributed by NOAA. Positions, heights and decorations
are approximate. The walk does not identify burials or verify real-world access.
https://www.fisheries.noaa.gov/inport/item/60158

The map license applies to the geographic database. Software and font
license notices follow.
`;

const notices = licenses.map(([name, path]) => name + '\n' + readFileSync('node_modules/' + path, 'utf8'));
writeFileSync('game/public/generated/credits.txt', [attribution, ...notices].join('\n\n'));
