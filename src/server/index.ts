import { resolve } from 'node:path';
import { loadConfig, type ServerConfig } from './config.ts';
import { start } from './start.ts';

// Built layout: dist/node/server/index.js serves dist/client.
const clientDir = resolve(import.meta.dirname, '../../client');

let config: ServerConfig;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

await start(config, clientDir);
