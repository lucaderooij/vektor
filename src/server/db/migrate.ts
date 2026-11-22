import { resolve } from 'node:path';

// Source: src/server/db/migrate.ts → <root>/drizzle.
// Built:  dist/node/server/db/migrate.js → <root>/drizzle.
const isBuilt = import.meta.filename.endsWith('.js');

/** The generated SQL migrations (drizzle-kit output). */
export const MIGRATIONS_DIR = resolve(
  import.meta.dirname,
  isBuilt ? '../../../../drizzle' : '../../../drizzle',
);
