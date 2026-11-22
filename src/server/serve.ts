import { serve } from '@hono/node-server';
import type { Hono } from 'hono';
import type { ServerConfig } from './config.ts';

/** Starts the HTTP server and shuts it down cleanly on SIGINT/SIGTERM (docker stop). */
export function startServer(app: Hono, config: ServerConfig): void {
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    console.log(`Vektor listening on http://${info.address}:${info.port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    // Don't hang forever on open keep-alive connections.
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
