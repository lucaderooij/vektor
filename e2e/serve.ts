import pg from 'pg';
import { e2eDatabase } from '../src/server/test/e2e-database.ts';

/*
 * Serves the production build on a new, empty database: what a test finds never depends on
 * earlier runs. Only local end-to-end databases (see e2eDatabase).
 */
const { name, adminUrl } = e2eDatabase(process.env['DATABASE_URL'] ?? '');
const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${name}`);
await admin.end();

const built = '../dist/node/server/index.js';
await import(built);
