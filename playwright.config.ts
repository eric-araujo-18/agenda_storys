import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta no build de produção (o mesmo que vai para o ar).
 * Rode `npx playwright install chromium` uma vez, ou aponte PW_CHROMIUM_PATH
 * para um Chromium/Chrome já instalado.
 */
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    acceptDownloads: true,
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 240_000,
  },
  projects: [
    {
      name: 'celular',
      use: { ...devices['Pixel 7'], launchOptions: { executablePath } },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 }, launchOptions: { executablePath } },
    },
  ],
});
