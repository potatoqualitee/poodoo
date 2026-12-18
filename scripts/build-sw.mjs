import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dist = 'game/dist';
const worker = readFileSync('game/sw.js', 'utf8');
const files = [
  'index.html',
  'manifest.webmanifest',
  'art/liberty-rice-mill.png',
  'generated/kaplan.json',
  'generated/credits.txt',
  'apple-touch-icon.png',
  'favicon-16.png',
  'favicon-32.png',
  'icon.png',
  'icon-512.png',
  'icon-maskable.png',
  ...readdirSync(dist + '/assets').sort().map(name => 'assets/' + name),
];

// Include unversioned public files as well as Vite's lazy chunks and fonts.
const version = createHash('sha256').update(worker);
for (const file of files) {
  version.update(file).update(readFileSync(dist + '/' + file));
}
const paths = files.map(file => file === 'index.html' ? '/' : '/' + file);
writeFileSync(dist + '/sw.js', [
  `const version = '${version.digest('hex')}';`,
  `const paths = ${JSON.stringify(paths)};`,
  worker,
].join('\n'));
