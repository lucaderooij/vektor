import { dehydrate, hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import type { KeyValue } from './storage.ts';

/** Bump when the shape of cached API data changes, so an old cache is not shown. */
export const CACHE_VERSION = 1;
export const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const KEY = 'query-cache';

interface SavedCache {
  version: number;
  savedAt: number;
  state: DehydratedState;
}

function isSavedCache(value: unknown): value is SavedCache {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['version'] === 'number' &&
    typeof v['savedAt'] === 'number' &&
    typeof v['state'] === 'object' &&
    v['state'] !== null
  );
}

/** Saves the server data the screens show (not the health check), so it opens offline. */
export async function saveQueryCache(client: QueryClient, kv: KeyValue, now: number) {
  const state = dehydrate(client, {
    // Any query holding data, also one whose last refetch failed (offline, PC unreachable):
    // TanStack keeps the data then, and so must the saved cache.
    shouldDehydrateQuery: (query) =>
      query.state.data !== undefined && query.queryKey[0] !== 'health',
    shouldDehydrateMutation: () => false,
  });
  await kv.set(KEY, { version: CACHE_VERSION, savedAt: now, state } satisfies SavedCache);
}

export async function restoreQueryCache(client: QueryClient, kv: KeyValue, now: number) {
  const saved = await kv.get(KEY);
  if (!isSavedCache(saved)) return;
  if (saved.version !== CACHE_VERSION || now - saved.savedAt > CACHE_MAX_AGE_MS) return;
  hydrate(client, saved.state);
}

/** Saves after changes (at most once a second) and when the app is hidden. */
export function startPersisting(client: QueryClient, kv: KeyValue): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    void saveQueryCache(client, kv, Date.now()).catch(() => {
      // Storage full or unavailable: the next change tries again.
    });
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' && event.type !== 'removed') return;
    timer ??= setTimeout(save, 1000);
  });
  // iOS may end a hidden app without warning: save now.
  const onHide = () => {
    if (document.visibilityState !== 'hidden') return;
    if (timer !== null) clearTimeout(timer);
    save();
  };
  const onPageHide = () => {
    if (timer !== null) clearTimeout(timer);
    save();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
    if (timer !== null) clearTimeout(timer);
  };
}
