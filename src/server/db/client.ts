import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { MIGRATIONS_DIR } from './migrate.ts';
import * as schema from './schema.ts';
import type { Db } from './types.ts';

export interface DbHandle {
  db: Db;
  /** Applies all pending migrations. Throws on failure, so start-up stops. */
  migrate: () => Promise<void>;
  close: () => Promise<void>;
}

/** A pooled node-postgres connection for production and development. */
export function createDb(url: string): DbHandle {
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 });
  // An idle client losing its connection (e.g. the database restarts) must not crash the app.
  pool.on('error', (err) => {
    console.error('Database pool error:', err.message);
  });
  const db = drizzle({ client: pool, schema });
  return {
    db,
    migrate: () => migrate(db, { migrationsFolder: MIGRATIONS_DIR }),
    close: () => pool.end(),
  };
}
