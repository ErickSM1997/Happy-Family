import { defineConfig, devices } from '@playwright/test';

/**
 * Ponta a ponta na versão web do app, contra a réplica local do Supabase.
 * Cada pessoa usa um contexto de navegador separado, como dois celulares.
 */
export default defineConfig({
  testDir: '.',
  outputDir: './.results',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  globalSetup: './support/global-setup.ts',
  use: {
    baseURL: 'http://localhost:8082',
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'PORT=8082 node scripts/serve-dist.mjs',
    cwd: '..',
    url: 'http://localhost:8082',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
