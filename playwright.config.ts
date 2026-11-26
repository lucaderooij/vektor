import { defineConfig, devices } from '@playwright/test';

const isCI = process.env['CI'] === 'true';
// Set by ci/validate.sh: one server and one database for every project, one after another.
const SHARED_DATABASE_URL = process.env['E2E_DATABASE_URL'];
const shared = isCI || SHARED_DATABASE_URL !== undefined;
const SHARED_PORT = 4173;

// The owner's iPhone (WebKit), an Android phone (Chromium) and desktop.
const targets = [
  { name: 'iphone', device: devices['iPhone 17'], port: 4174 },
  { name: 'android', device: devices['Pixel 10'], port: 4175 },
  { name: 'desktop', device: devices['Desktop Chrome'], port: 4176 },
];

function server(port: number, command: string, databaseUrl: string | undefined) {
  return {
    command,
    url: `http://127.0.0.1:${port}/api/health`,
    env: {
      PORT: String(port),
      HOST: '127.0.0.1',
      ...(databaseUrl === undefined ? {} : { DATABASE_URL: databaseUrl }),
    },
    // Never one that happens to be running: it could be an old build.
    reuseExistingServer: false,
    timeout: 30_000,
  };
}

/**
 * End-to-end tests run against the production build (`npm run build` first) and a real
 * Postgres (`docker compose -f compose.dev.yaml up -d --wait` locally). Locally the three
 * projects run side by side, each with its own server and a new database (e2e/serve.ts).
 */
export default defineConfig({
  testDir: './e2e',
  // One in-progress workout per user: within a project, tests run one at a time.
  fullyParallel: false,
  workers: shared ? 1 : targets.length,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // A browser that dies at launch can hang a run (seen with WebKit on Windows). One after another
  // (CI, and ci/validate.sh locally) the run takes longer, under validate.sh's own time limit.
  ...(shared ? {} : { globalTimeout: 15 * 60_000 }),
  reporter: isCI ? [['list']] : [['list'], ['html', { open: 'never' }]],
  // Recording every test costs a tenth of the time. CI, short of it, only records a retry.
  use: { trace: isCI ? 'on-first-retry' : 'retain-on-failure' },
  projects: targets.map(({ name, device, port }) => ({
    name,
    workers: 1,
    use: { ...device, baseURL: `http://127.0.0.1:${shared ? SHARED_PORT : port}` },
  })),
  webServer: shared
    ? server(SHARED_PORT, 'npm run start', SHARED_DATABASE_URL)
    : targets.map(({ name, port }) =>
        server(
          port,
          'node e2e/serve.ts',
          `postgres://vektor:vektor@127.0.0.1:5433/vektor_e2e_${name}`,
        ),
      ),
});
