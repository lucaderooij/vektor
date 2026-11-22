import { createApp } from './app.ts';
import type { ServerConfig } from './config.ts';
import { createDb } from './db/client.ts';
import { startServer } from './serve.ts';

/**
 * Migrates the database, then serves. A failed migration exits non-zero before the server
 * listens, so the container never reports healthy on a half-migrated database.
 */
export async function start(config: ServerConfig, clientDir?: string): Promise<void> {
  const { db, migrate, close } = createDb(config.databaseUrl);
  try {
    await migrate();
  } catch (error) {
    console.error('Database migration failed:', error instanceof Error ? error.message : error);
    await close();
    process.exit(1);
  }
  console.log('Database migrations applied.');
  startServer(createApp(clientDir === undefined ? { db } : { db, clientDir }), config, close);
}
