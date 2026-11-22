import { serve } from '@hono/node-server';
import type { Hono } from 'hono';
import type { ServerConfig } from './config.ts';

/** Starts the HTTP server and shuts down cleanly on SIGINT/SIGTERM (docker stop). */
export function startServer(
  app: Hono,
  config: Pick<ServerConfig, 'port' | 'host'>,
  onClose: () => Promise<void> = () => Promise.resolve(),
): void {
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    console.log(`Vektor listening on http://${info.address}:${info.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      void onClose().finally(() => process.exit(0));
    });
    // Don't hang forever on open keep-alive connections.
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
