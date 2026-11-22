import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = process.env['CI'] === 'true';
// The e2e database in the dev Compose project (compose.dev.yaml); CI starts its own.
const DATABASE_URL =
  process.env['E2E_DATABASE_URL'] ?? 'postgres://vektor:vektor@127.0.0.1:5433/vektor_e2e';

/**
 * End-to-end tests run against the production build (`npm run build` first) and a real
 * Postgres (`docker compose -f compose.dev.yaml up -d --wait` locally).
 * Projects: the owner's iPhone (WebKit), an Android phone (Chromium) and desktop.
 */
export default defineConfig({
  testDir: './e2e',
  // One database and one in-progress workout per user: tests run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list']] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 17'] } },
    { name: 'android', use: { ...devices['Pixel 10'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run start',
    url: `http://127.0.0.1:${PORT}/api/health`,
    env: { PORT: String(PORT), HOST: '127.0.0.1', DATABASE_URL },
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
});
