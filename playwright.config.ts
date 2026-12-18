import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const baseURL = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './tests',
  outputDir: join(tmpdir(), 'poodoo-prairie-tests'),
  reporter: 'list',
  use: { baseURL },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run dev -- --port 4173',
    url: baseURL,
    reuseExistingServer: false,
  },
});
