import { defineConfig, devices } from '@playwright/test'
import { API_URL, WEB_URL } from './support/env.ts'

/**
 * Full-stack e2e against the REAL Keycloak, API and web app.
 * - Postgres + Keycloak must run (docker compose up -d / npm run setup).
 * - API and web: reused if already running (npm run dev), otherwise started here.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false, // files run in parallel; tests inside a file run in order
  retries: 0, // a flaky test should fail loudly, not be retried away
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './support/global-setup.ts',
  globalTeardown: './support/global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Logs every persona in once through the Keycloak form and saves the SSO session.
    { name: 'login', testMatch: /auth\.setup\.ts/ },
    // Request-level proof table: no browser needed.
    { name: 'api', testMatch: /api-matrix\.spec\.ts/ },
    {
      name: 'browser',
      testMatch: /\.spec\.ts/,
      testIgnore: /api-matrix\.spec\.ts/,
      dependencies: ['login'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm --prefix apps/api run start:dev',
      cwd: '..',
      url: `${API_URL}/health`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm --prefix apps/web run dev',
      cwd: '..',
      url: WEB_URL,
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
})
