import { defineConfig } from '@playwright/test';
import local from './playwright.config';

const sites = {
  town: 'https://poodoo.town',
  pages: 'https://poodoo-9ar.pages.dev',
};

export default defineConfig({
  ...local,
  webServer: undefined,
  use: { userAgent: 'PoodooPrairie-SiteCheck/1.0' },
  projects: Object.entries(sites).flatMap(([site, baseURL]) =>
    local.projects!.map(project => ({
      ...project,
      name: site + '-' + project.name,
      use: { ...project.use, baseURL },
    })),
  ),
});
