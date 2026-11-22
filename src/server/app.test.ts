import { describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../shared/api-error.ts';
import { createApp } from './app.ts';

describe('GET /api/health', () => {
  it('reports the server as ok', async () => {
    const res = await createApp().request('/api/health');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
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
    const res = await createApp().request(path, { method });

    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
    const body = apiErrorSchema.parse(await res.json());
    expect(body.error.code).toBe('not_found');
  });
});
