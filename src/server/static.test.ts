import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '../shared/api-error.ts';
import { createApp } from './app.ts';
import type { Db } from './db/types.ts';
import { createTestDb } from './test/db.ts';

let root: string;
let clientDir: string;
let db: Db;
let closeDb: () => Promise<void>;

beforeAll(async () => {
  ({ db, close: closeDb } = await createTestDb());
  // A secret file next to (outside) the client directory, to prove traversal can't reach it.
  root = mkdtempSync(join(tmpdir(), 'vektor-static-'));
  writeFileSync(join(root, 'secret.txt'), 'top secret');
  clientDir = join(root, 'client');
  mkdirSync(join(clientDir, 'assets'), { recursive: true });
  writeFileSync(join(clientDir, 'index.html'), '<!doctype html><p>shell</p>');
  writeFileSync(join(clientDir, 'assets', 'app.js'), 'console.log("app");');
  writeFileSync(join(clientDir, 'sw.js'), 'self.addEventListener("fetch", () => {});');
  writeFileSync(join(clientDir, 'manifest.webmanifest'), '{"name":"Vektor"}');
});

describe('PWA files', () => {
  it('serves the service worker uncached, so a deploy is picked up', async () => {
    const res = await app().request('/sw.js');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    expect(res.headers.get('cache-control')).toBe('no-cache');
  });

  it('serves the manifest uncached with its media type', async () => {
    const res = await app().request('/manifest.webmanifest');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/manifest+json');
    expect(res.headers.get('cache-control')).toBe('no-cache');
  });
});

afterAll(async () => {
  rmSync(root, { recursive: true, force: true });
  await closeDb();
});

const app = () => createApp({ db, clientDir });

describe('serving the built client', () => {
  it.each(['/', '/workouts', '/workouts/2026.11.22', '/exercises/abc/edit'])(
    'GET %s returns the app shell',
    async (path) => {
      const res = await app().request(path);

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(await res.text()).toContain('shell');
    },
  );

  it('serves index.html with no-cache so a deploy is picked up', async () => {
    const res = await app().request('/');

    expect(res.headers.get('cache-control')).toBe('no-cache');
  });

  it('serves a static asset', async () => {
    const res = await app().request('/assets/app.js');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    expect(await res.text()).toContain('console.log');
  });

  it('serves hashed assets as immutable', async () => {
    const res = await app().request('/assets/app.js');

    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });

  it('returns 404, not the shell, for a missing asset', async () => {
    const res = await app().request('/assets/missing.js');

    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('shell');
  });

  it.each(['/../secret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt'])(
    'never serves files outside the client directory: %s',
    async (path) => {
      const res = await app().request(path);

      expect(await res.text()).not.toContain('top secret');
    },
  );

  it.each(['/api/nope', '/api', '/api/'])(
    'still answers %s with the JSON 404 when the client is served',
    async (path) => {
      const res = await app().request(path);

      expect(res.status).toBe(404);
      expect(apiErrorSchema.parse(await res.json()).error.code).toBe('not_found');
    },
  );

  it('does not answer non-GET requests with the shell', async () => {
    const res = await app().request('/workouts', { method: 'POST' });

    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('shell');
  });
});
