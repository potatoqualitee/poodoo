import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

function localSurvey(enabled: boolean) {
  function read(name: string) {
    const path = resolve('review', name);
    return enabled && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
  }

  const slabs = read('slabs.json');
  const observations = slabs && read('street-forms.json');
  const corrections = observations && read('street-edits.json');
  const edits = corrections && {
    extra: corrections.extra, omit: corrections.omit, cross: corrections.cross, strips: corrections.strips,
  };
  // Keep the frame references, click measurements and excluded observations out of the game.
  const shapes = observations && Object.fromEntries(Object.keys(observations).map(key => {
    const { height, marker, markerHeight, standing, dark, flowers, flowerOffset, end } = observations[key];
    return [key, { height, marker, markerHeight, standing, dark, flowers, flowerOffset, end }];
  }));
  return {
    __STREET_FORMS__: JSON.stringify(shapes),
    __LOCAL_SLABS__: JSON.stringify(slabs),
    __STREET_EDITS__: JSON.stringify(edits),
  };
}

export default defineConfig(({command, isPreview}) => ({
  define: localSurvey(command === 'serve' && !isPreview),
  root: 'game',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { allow: [resolve('game'), resolve('node_modules'), resolve('world/generated'), resolve('world/holy-rosary-detail.json'),
      resolve('world/holy-rosary-memorials.json'), resolve('world/holy-rosary-own-names.json'),
      resolve('world/holy-rosary-record-links.json'),
      resolve('world/holy-rosary-inscriptions.json'),
      resolve('world/holy-rosary-scene.json'), resolve('world/holy-rosary-relief.json'),
      resolve('world/holy-rosary-corrections.json'),
      resolve('world/holy-rosary-alignment.json'),
      resolve('art-direction/h3-lane-v03')] },
  },
  build: {
    // Phaser ships as one large engine module, loaded only when entering the map.
    chunkSizeWarningLimit: 2000,
  },
}));
