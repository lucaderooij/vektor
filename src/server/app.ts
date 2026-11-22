import { Hono } from 'hono';
import { apiError } from '../shared/api-error.ts';
import { mountClient } from './client.ts';
import type { Db } from './db/types.ts';
import { mountHealth } from './health.ts';

export interface AppOptions {
  db: Db;
  /** Directory with the built client (index.html + assets). Omit to serve the API only. */
  clientDir?: string;
}

function notFound() {
  return apiError('not_found', 'No such API route.');
}

function createApi(db: Db): Hono {
  const api = new Hono();

  mountHealth(api, db);

  api.all('*', (c) => c.json(notFound(), 404));

  return api;
}

export function createApp(options: AppOptions): Hono {
  const app = new Hono();

  app.route('/api', createApi(options.db));
  app.all('/api', (c) => c.json(notFound(), 404));

  if (options.clientDir !== undefined) mountClient(app, options.clientDir);

  app.onError((err, c) => {
    console.error(err);
    return c.json(apiError('internal', 'Internal server error.'), 500);
  });

  return app;
}
