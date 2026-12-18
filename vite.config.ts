import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'game',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { allow: [resolve('game'), resolve('node_modules'), resolve('world/generated'), resolve('art-direction/h3-lane-v03')] },
  },
  build: {
    // Phaser ships as one large engine module, loaded only when entering the map.
    chunkSizeWarningLimit: 2000,
  },
});
