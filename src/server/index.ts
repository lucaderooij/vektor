import { resolve } from 'node:path';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { startServer } from './serve.ts';

// Built layout: dist/node/server/index.js serves dist/client.
const clientDir = resolve(import.meta.dirname, '../../client');

startServer(createApp({ clientDir }), loadConfig(process.env));
