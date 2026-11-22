import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Hono } from 'hono';

const ASSETS_PREFIX = '/assets/';
const IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Serves the built client from `clientDir`: real files first, then the app shell (index.html)
 * for any other GET so client-side routes work on reload. Missing files under /assets/ get a
 * 404 instead of the shell, so a stale page never receives HTML for a script URL.
 */
export function mountClient(app: Hono, clientDir: string): void {
  // serveStatic builds its response before calling its hooks, so cache headers go on afterwards.
  app.use('*', async (c, next) => {
    await next();
    if (c.res.status === 200 && !c.res.headers.has('Cache-Control')) {
      // Vite fingerprints everything under /assets/; every other file must revalidate.
      c.res.headers.set(
        'Cache-Control',
        c.req.path.startsWith(ASSETS_PREFIX) ? IMMUTABLE : 'no-cache',
      );
    }
  });

  app.use('*', serveStatic({ root: clientDir }));

  app.get('*', async (c) => {
    if (c.req.path.startsWith(ASSETS_PREFIX)) return c.notFound();

    const html = await readFile(join(clientDir, 'index.html'), 'utf8');
    c.header('Cache-Control', 'no-cache');
    return c.html(html);
  });
}
