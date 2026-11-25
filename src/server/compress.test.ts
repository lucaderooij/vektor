import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import type { Db } from './db/types.ts';
import { createTestDb } from './test/db.ts';

let root: string;
let db: Db;
let closeDb: () => Promise<void>;

// Larger than the 1 kB under which compressing gains nothing.
const SCRIPT = `console.log(${JSON.stringify('vektor '.repeat(400))});`;
const FONT = Buffer.alloc(4000, 7);

beforeAll(async () => {
  ({ db, close: closeDb } = await createTestDb());
  root = mkdtempSync(join(tmpdir(), 'vektor-compress-'));
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'index.html'), `<!doctype html><p>${'shell '.repeat(300)}</p>`);
  writeFileSync(join(root, 'assets', 'app.js'), SCRIPT);
  writeFileSync(join(root, 'assets', 'font.woff2'), FONT);

  // Enough exercises for a list of several kB.
  for (let n = 0; n < 60; n++) {
    const res = await app().request('/api/exercises', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: crypto.randomUUID(), name: `Exercise number ${n}` }),
    });
    expect(res.status).toBeLessThan(300);
  }
});

afterAll(async () => {
  rmSync(root, { recursive: true, force: true });
  await closeDb();
});

const app = () => createApp({ db, clientDir: root });

const get = (path: string, encoding?: string) =>
  app().request(path, { headers: encoding ? { 'Accept-Encoding': encoding } : {} });

async function bytes(res: Response): Promise<Buffer> {
  return Buffer.from(await res.arrayBuffer());
}

async function gunzip(res: Response): Promise<Buffer> {
  if (!res.body) throw new Error('No body.');
  return bytes(new Response(res.body.pipeThrough(new DecompressionStream('gzip'))));
}

describe('compressing responses', () => {
  it.each([
    ['the API', '/api/exercises', 'application/json'],
    ['a script', '/assets/app.js', 'javascript'],
    ['the app shell', '/history', 'text/html'],
  ])('gzips %s for a client that accepts it, to the same content', async (_, path, type) => {
    const plain = await bytes(await get(path));
    const res = await get(path, 'gzip, deflate, br');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain(type);
    expect(res.headers.get('content-encoding')).toBe('gzip');
    expect(res.headers.get('vary')).toMatch(/accept-encoding/i);
    expect(res.headers.has('content-length')).toBe(false);
    const body = await gunzip(res.clone());
    expect(body.equals(plain)).toBe(true);
    expect((await bytes(res)).length).toBeLessThan(plain.length / 2);
  });

  it('sends a client that accepts no compression the same bytes as before', async () => {
    const res = await get('/assets/app.js');

    expect(res.headers.has('content-encoding')).toBe(false);
    expect(res.headers.get('content-length')).toBe(String(Buffer.byteLength(SCRIPT)));
    expect((await bytes(res)).toString()).toBe(SCRIPT);
  });

  it('keeps the cache headers of the built files', async () => {
    const asset = await get('/assets/app.js', 'gzip');
    const shell = await get('/', 'gzip');

    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(shell.headers.get('cache-control')).toBe('no-cache');
  });

  it('leaves files that are compressed already as they are', async () => {
    const res = await get('/assets/font.woff2', 'gzip');

    expect(res.headers.has('content-encoding')).toBe(false);
    expect((await bytes(res)).equals(FONT)).toBe(true);
  });

  it('leaves a response without a body without one', async () => {
    const { exercises } = (await (await get('/api/exercises')).json()) as {
      exercises: { id: string }[];
    };
    const [exercise] = exercises;
    const res = await app().request(`/api/exercises/${exercise?.id}`, {
      method: 'DELETE',
      headers: { 'Accept-Encoding': 'gzip' },
    });

    expect(res.status).toBe(204);
    expect(res.headers.has('content-encoding')).toBe(false);
    expect((await bytes(res)).length).toBe(0);
  });

  it('leaves part of a file, asked for by range, as it is', async () => {
    const res = await app().request('/assets/app.js', {
      headers: { 'Accept-Encoding': 'gzip', Range: 'bytes=0-9' },
    });

    expect(res.status).toBe(206);
    expect(res.headers.has('content-encoding')).toBe(false);
    expect((await bytes(res)).toString()).toBe(SCRIPT.slice(0, 10));
  });
});
