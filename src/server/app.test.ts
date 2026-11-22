import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../shared/api-error.ts';
import { createApp } from './app.ts';
import type { Db } from './db/types.ts';
import { createTestDb } from './test/db.ts';

let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});

afterAll(async () => {
  await close();
});

describe('GET /api/health', () => {
  it('reports the server and database as ok', async () => {
    const res = await createApp({ db }).request('/api/health');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', database: 'ok' });
  });

  it('answers 503 when the database is unavailable', async () => {
    const broken = await createTestDb();
    await broken.close();

    const res = await createApp({ db: broken.db }).request('/api/health');

    expect(res.status).toBe(503);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe('database_unavailable');
  });
});

describe('unknown API routes', () => {
  it.each([
    ['GET', '/api/does-not-exist'],
    ['GET', '/api'],
    ['GET', '/api/'],
    ['GET', '/api/health/extra'],
    ['POST', '/api/nope'],
    ['DELETE', '/api/health'],
  ])('%s %s returns a JSON 404 in the shared error shape', async (method, path) => {
    const res = await createApp({ db }).request(path, { method });

    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
    const body = apiErrorSchema.parse(await res.json());
    expect(body.error.code).toBe('not_found');
  });
});
