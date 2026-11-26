import {
  onlineManager,
  type Query,
  type QueryClient,
  type QueryFunctionContext,
} from '@tanstack/react-query';
import { ApiRequestError } from '../api/request.ts';
import type { Op } from './ops.ts';

/** The server data a kind of change is in. */
interface BaseQuery {
  queryKey: string[];
  queryFn?(context: QueryFunctionContext<string[]>): unknown;
}

export interface BaseQueries {
  workouts: BaseQuery;
  routines: BaseQuery;
  bodyEntries: BaseQuery;
}

const SYNCED_KEYS = new Set(['workouts', 'exercises', 'routines', 'settings', 'body-entries']);

const isSynced = (q: { queryKey: readonly unknown[] }) => SYNCED_KEYS.has(String(q.queryKey[0]));
const isEmpty = (q: Query) => q.state.data === undefined;
const isMissing = (error: unknown) => error instanceof ApiRequestError && error.status === 404;

/**
 * Refetches every workout, exercise, routine, settings and body entries query. True when the device has no more
 * need of the synced changes: the server's copy of what they are in has been loaded since, all
 * other data here is fresh, and nothing on the screen still waits for its first answer. Until
 * then the changes are what the screens show.
 */
export function createRefetch(client: QueryClient, base: BaseQueries) {
  const cache = client.getQueryCache();

  function basesOf(synced: Op[]): BaseQuery[] {
    return [
      ...(synced.some((op) => 'workoutId' in op) ? [base.workouts] : []),
      ...(synced.some((op) => 'routineId' in op) ? [base.routines] : []),
      ...(synced.some((op) => 'entryId' in op) ? [base.bodyEntries] : []),
    ];
  }

  return async function refetch(synced: Op[]): Promise<boolean> {
    // Nothing can be fetched; a fetch would wait for the connection, and the sync with it.
    if (!onlineManager.isOnline()) return false;
    const start = Date.now();

    // A first answer already on its way may be from before the changes got there.
    await client.cancelQueries({
      predicate: (q) => isSynced(q) && isEmpty(q),
      type: 'active',
      fetchStatus: 'fetching',
    });

    const needed = basesOf(synced);
    // What a screen uses is refetched with the rest; anything else is loaded here.
    const loading = needed.filter(
      ({ queryKey }) => cache.find({ queryKey, exact: true })?.isActive() !== true,
    );
    const loaded = new Set(loading.map(({ queryKey }) => queryKey.join()));
    await Promise.all([
      ...loading.map((query) => client.query({ ...query }).catch(() => undefined)),
      client.refetchQueries({
        predicate: (q) => isSynced(q) && !loaded.has(q.queryKey.join()),
        type: 'all',
      }),
    ]);
    // Screens opened meanwhile.
    await client.refetchQueries({
      predicate: (q) => isSynced(q) && isEmpty(q),
      type: 'active',
      fetchStatus: 'fetching',
    });

    let fresh = needed.every(({ queryKey }) => client.getQueryState(queryKey)?.data !== undefined);
    for (const query of cache.findAll({ predicate: isSynced })) {
      if (query.isDisabled()) continue;
      if (isEmpty(query)) {
        if (query.isActive() && !isMissing(query.state.error)) fresh = false;
        continue;
      }
      if (isMissing(query.state.error)) {
        // A workout deleted on this or another device: its detail is gone, not stale.
        client.removeQueries({ queryKey: query.queryKey, exact: true });
        continue;
      }
      if (query.state.dataUpdatedAt < start) fresh = false;
    }
    return fresh;
  };
}
