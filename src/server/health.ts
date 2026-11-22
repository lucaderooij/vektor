import { sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import type { ApiEnv } from './http.ts';
import { apiError } from '../shared/api-error.ts';
import type { Db } from './db/types.ts';

const DB_TIMEOUT_MS = 2000;

async function databaseIsUp(db: Db): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, DB_TIMEOUT_MS);
  });
  try {
    const query = db.execute(sql`select 1`).then(
      () => true,
      () => false,
    );
    return await Promise.race([query, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** GET /health: used by the Docker healthcheck and the app's online indicator. */
export function mountHealth(api: Hono<ApiEnv>, db: Db): void {
  api.get('/health', async (c) => {
    if (!(await databaseIsUp(db))) {
      return c.json(apiError('database_unavailable', 'The database is not reachable.'), 503);
    }
    return c.json({ status: 'ok', database: 'ok' });
  });
}
