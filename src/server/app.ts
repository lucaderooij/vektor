import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { apiError } from '../shared/api-error.ts';
import { OWNER_USER_ID } from '../shared/owner.ts';
import { mountClient } from './client.ts';
import type { Db } from './db/types.ts';
import { bodyEntryRoutes } from './features/body/routes.ts';
import { exerciseRoutes } from './features/exercises/routes.ts';
import { routineRoutes } from './features/routines/routes.ts';
import { settingsRoutes } from './features/settings/routes.ts';
import { setRoutes, workoutExerciseRoutes, workoutRoutes } from './features/workouts/routes.ts';
import { mountHealth } from './health.ts';
import type { ApiEnv } from './http.ts';
import { ApiProblem } from './problem.ts';

export interface AppOptions {
  db: Db;
  /** Directory with the built client (index.html + assets). Omit to serve the API only. */
  clientDir?: string;
}

function notFound() {
  return apiError('not_found', 'No such API route.');
}

function createApi(db: Db): Hono<ApiEnv> {
  const api = new Hono<ApiEnv>();

  // No login in v1: every request is the owner. Accounts later set this from the session.
  api.use('*', async (c, next) => {
    c.set('userId', OWNER_USER_ID);
    await next();
  });

  mountHealth(api, db);
  api.route('/exercises', exerciseRoutes(db));
  api.route('/workouts', workoutRoutes(db));
  api.route('/workout-exercises', workoutExerciseRoutes(db));
  api.route('/sets', setRoutes(db));
  api.route('/routines', routineRoutes(db));
  api.route('/settings', settingsRoutes(db));
  api.route('/body-entries', bodyEntryRoutes(db));

  api.all('*', (c) => c.json(notFound(), 404));

  return api;
}

export function createApp(options: AppOptions): Hono {
  const app = new Hono();

  // gzip for clients that accept it (every browser); Tailscale's proxy passes responses as they are.
  // Not for files that are compressed already (fonts, images), ranges, or files under 1 kB (JSON has
  // no length beforehand, so a small answer is gzipped too: some 20 bytes more, nothing to notice).
  app.use('*', compress());

  app.route('/api', createApi(options.db));
  app.all('/api', (c) => c.json(notFound(), 404));

  if (options.clientDir !== undefined) mountClient(app, options.clientDir);

  app.onError((err, c) => {
    if (err instanceof ApiProblem) {
      return c.json(apiError(err.code, err.message, err.details), err.status);
    }
    console.error(err);
    return c.json(apiError('internal', 'Internal server error.'), 500);
  });

  return app;
}
