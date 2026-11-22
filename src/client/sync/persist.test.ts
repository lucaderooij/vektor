import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { CACHE_MAX_AGE_MS, CACHE_VERSION, restoreQueryCache, saveQueryCache } from './persist.ts';
import { memoryKeyValue } from './storage.ts';

const NOW = Date.parse('2026-11-22T12:00:00Z');

async function filledClient() {
  const client = new QueryClient();
  await client.query({ queryKey: ['exercises'], queryFn: () => [{ id: 'a' }] });
  await client.query({ queryKey: ['health'], queryFn: () => ({ ok: true }) });
  await client
    .query({
      queryKey: ['workouts', 'active'],
      queryFn: () => Promise.reject(new Error('down')),
      retry: false,
    })
    .catch(() => undefined);
  return client;
}

describe('query cache persistence', () => {
  it('saves only successful queries, excluding health', async () => {
    const kv = memoryKeyValue();
    await saveQueryCache(await filledClient(), kv, NOW);
    const saved = (await kv.get('query-cache')) as { state: { queries: { queryKey: unknown }[] } };
    expect(saved.state.queries.map((q) => q.queryKey)).toEqual([['exercises']]);
  });

  it('restores a saved cache into a fresh client', async () => {
    const kv = memoryKeyValue();
    await saveQueryCache(await filledClient(), kv, NOW);
    const fresh = new QueryClient();
    await restoreQueryCache(fresh, kv, NOW + 1000);
    expect(fresh.getQueryData(['exercises'])).toEqual([{ id: 'a' }]);
  });

  it('discards a cache older than 30 days or from another CACHE_VERSION', async () => {
    const kv = memoryKeyValue();
    await saveQueryCache(await filledClient(), kv, NOW);
    const late = new QueryClient();
    await restoreQueryCache(late, kv, NOW + CACHE_MAX_AGE_MS + 1);
    expect(late.getQueryData(['exercises'])).toBeUndefined();

    const saved = (await kv.get('query-cache')) as Record<string, unknown>;
    await kv.set('query-cache', { ...saved, version: CACHE_VERSION + 1 });
    const other = new QueryClient();
    await restoreQueryCache(other, kv, NOW);
    expect(other.getQueryData(['exercises'])).toBeUndefined();
  });

  it('ignores a missing or malformed saved cache', async () => {
    const kv = memoryKeyValue();
    await restoreQueryCache(new QueryClient(), kv, NOW);
    await kv.set('query-cache', 'garbage');
    await expect(restoreQueryCache(new QueryClient(), kv, NOW)).resolves.toBeUndefined();
  });

  it('keeps data whose refetch failed (offline), so a reopen still shows it', async () => {
    const client = new QueryClient();
    await client.query({ queryKey: ['workouts', 'active'], queryFn: () => ({ id: 'w' }) });
    await client
      .query({
        queryKey: ['workouts', 'active'],
        queryFn: () => Promise.reject(new Error('unreachable')),
        retry: false,
        staleTime: 0,
      })
      .catch(() => undefined);
    expect(client.getQueryState(['workouts', 'active'])?.status).toBe('error');

    const kv = memoryKeyValue();
    await saveQueryCache(client, kv, NOW);
    const fresh = new QueryClient();
    await restoreQueryCache(fresh, kv, NOW);
    expect(fresh.getQueryData(['workouts', 'active'])).toEqual({ id: 'w' });
  });
});
