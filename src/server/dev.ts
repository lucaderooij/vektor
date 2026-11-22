import { loadConfig } from './config.ts';
import { start } from './start.ts';

// Development: API only on :3001. Vite serves the client on :5173 and proxies /api here.
// The database is the separate dev Compose project (compose.dev.yaml); never production data.
const config = loadConfig({
  DATABASE_URL: 'postgres://vektor:vektor@127.0.0.1:5433/vektor_dev',
  ...process.env,
  PORT: '3001',
  HOST: '127.0.0.1',
});

await start(config);
