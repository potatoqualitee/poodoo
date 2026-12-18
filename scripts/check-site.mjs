import { readdirSync } from 'node:fs';

// Keep accidental additions to Vite's public directory out of the Pages upload.
const allowed = [
  /^index\.html$/,
  /^sw\.js$/,
  /^manifest\.webmanifest$/,
  /^(favicon-16|favicon-32|icon|icon-512|icon-maskable|apple-touch-icon)\.png$/,
  /^(robots\.txt|sitemap\.xml)$/,
  /^art\/poodoo-prairie\.png$/,
  /^art\/liberty-rice-mill\.png$/,
  /^art\/poodoo-(wide|square)\.jpg$/,
  /^generated\/(credits\.txt|kaplan\.json)$/,
  /^assets\/(index|atlas)-[\w-]+\.(js|css)$/,
  /^assets\/oak-[ab]-[\w-]+\.png$/,
  /^assets\/jersey-10-latin-400-normal-[\w-]+\.woff2?$/,
];

function checkDirectory(dir, prefix = '') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) {
      checkDirectory(dir + '/' + entry.name, name + '/');
    } else if (!entry.isFile() || !allowed.some((rule) => rule.test(name))) {
      throw new Error('Unexpected public file or symlink. Review game/dist before deployment.');
    } else {
      console.log(name);
    }
  }
}

checkDirectory('game/dist');
