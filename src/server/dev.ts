import { createApp } from './app.ts';
import { startServer } from './serve.ts';

// Development: API only. Vite serves the client on :5173 and proxies /api here.
startServer(createApp(), { port: 3001, host: '127.0.0.1' });
