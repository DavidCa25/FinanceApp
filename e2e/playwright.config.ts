import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas E2E: la PWA real (build web) contra Supabase local y la API real corriendo en Deno.
 * Requiere `supabase start`. Ver README › Pruebas E2E.
 */
const APP_PORT = 4173;
const API_PORT = 8000;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    ...devices['iPhone 13'],
    // Tamaño y táctil de iPhone sobre Chromium (el motor instalado en CI).
    defaultBrowserType: 'chromium',
    trace: 'off',
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
  },
  webServer: [
    {
      command: `node support/serve-static.mjs ../apps/mobile/dist-e2e ${APP_PORT}`,
      port: APP_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `node support/serve-api.mjs ${API_PORT}`,
      port: API_PORT,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
