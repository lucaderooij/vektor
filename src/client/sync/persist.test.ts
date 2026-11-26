import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { CACHE_MAX_AGE_MS, CACHE_VERSION, restoreQueryCache, saveQueryCache } from './persist.ts';
import { createRefetch } from './refetch.ts';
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

  describe('what the version before saved', () => {
    const answer = () => Promise.resolve([]);

    /** A device's data from when History was a query of its own. */
    async function savedBefore() {
      const client = new QueryClient();
      for (const queryKey of [['exercises'], ['workouts', 'history'], ['workouts', 'totals']]) {
        await client.query({ queryKey, queryFn: answer });
      }
      const kv = memoryKeyValue();
      await saveQueryCache(client, kv, NOW);
      const saved = (await kv.get('query-cache')) as Record<string, unknown>;
      await kv.set('query-cache', { ...saved, version: 1 });
      return kv;
    }

    it('is restored, without what no screen asks for any more', async () => {
      const client = new QueryClient();
      await restoreQueryCache(client, await savedBefore(), NOW);

      expect(
        client
          .getQueryCache()
          .getAll()
          .map((q) => q.queryKey),
      ).toEqual([['exercises']]);
    });

    it('never holds on to synced changes', async () => {
      const client = new QueryClient();
      await restoreQueryCache(client, await savedBefore(), NOW);
      await client.query({ queryKey: ['exercises'], queryFn: answer, staleTime: 0 });
      const refetch = createRefetch(client, {
        workouts: { queryKey: ['workouts', 'active'], queryFn: answer },
        routines: { queryKey: ['routines'], queryFn: answer },
        bodyEntries: { queryKey: ['body-entries'], queryFn: answer },
      });

      expect(await refetch([])).toBe(true);
    });

    it("isn't what this version saves: the one before can't refresh this one's data", async () => {
      const kv = memoryKeyValue();
      await saveQueryCache(await filledClient(), kv, NOW);

      expect(await kv.get('query-cache')).toMatchObject({ version: 2 });
    });
  });
});
