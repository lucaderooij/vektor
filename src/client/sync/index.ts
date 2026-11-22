import { exerciseListSchema } from '../../shared/exercises.ts';
import { activeWorkoutSchema } from '../../shared/workouts.ts';
import { ApiRequestError, apiRequest } from '../api/request.ts';
import { queryClient } from '../queryClient.ts';
import { createSyncRunner, httpSend } from './engine.ts';
import { openIdb } from './idb.ts';
import { Outbox } from './outbox.ts';
import { restoreQueryCache, startPersisting } from './persist.ts';
import { memoryKeyValue, memoryOpStore, type OpStore } from './storage.ts';

// Memory until IndexedDB is open; changes made in between are copied over.
let opStore: OpStore = memoryOpStore();
const store: OpStore = {
  all: () => opStore.all(),
  put: (op) => opStore.put(op),
  delete: (opId) => opStore.delete(opId),
};

export const outbox = new Outbox(store);

const SYNCED_KEYS = new Set(['workouts', 'exercises']);

/** Refetches every workout and exercise query; true when all of them now hold fresh data. */
async function refetchAll(): Promise<boolean> {
  const start = Date.now();
  const synced = {
    predicate: (q: { queryKey: readonly unknown[] }) => SYNCED_KEYS.has(String(q.queryKey[0])),
  };
  await queryClient.refetchQueries({ ...synced, type: 'all' });
  let fresh = true;
  for (const query of queryClient.getQueryCache().findAll(synced)) {
    if (query.isDisabled() || query.state.data === undefined) continue;
    const error = query.state.error;
    if (error instanceof ApiRequestError && error.status === 404) {
      // A workout deleted on this or another device: its detail is gone, not stale.
      queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
      continue;
    }
    if (query.state.dataUpdatedAt < start) fresh = false;
  }
  return fresh;
}

async function findExerciseIdByName(name: string): Promise<string | null> {
  const { exercises } = await apiRequest('/exercises', { schema: exerciseListSchema });
  const wanted = name.trim().toLowerCase();
  return exercises.find((e) => e.name.toLowerCase() === wanted)?.id ?? null;
}

async function findActiveWorkoutId(): Promise<string | null> {
  const { workout } = await apiRequest('/workouts/active', { schema: activeWorkoutSchema });
  return workout?.id ?? null;
}

const runner = createSyncRunner(
  {
    outbox,
    send: httpSend,
    findExerciseIdByName,
    findActiveWorkoutId,
    refetch: refetchAll,
    now: () => Date.now(),
  },
  (result) => {
    // A sync just learned whether the server answers: recheck now, so the connection notice
    // agrees ("Can't reach Vektor" rather than "Syncing", and gone once it's back).
    if (result !== 'idle') void queryClient.invalidateQueries({ queryKey: ['health'] });
  },
);

/** Ask for a sync now; harmless when one is running or nothing is pending. */
export function kickSync(): void {
  runner.kick();
}

/** Opens storage, restores the saved cache and outbox, and starts syncing. */
export async function initSync(): Promise<void> {
  const idb = await openIdb();
  const kv = idb?.kv ?? memoryKeyValue();
  if (idb) {
    for (const op of outbox.snapshot().ops) await idb.ops.put(op);
    opStore = idb.ops;
  }
  try {
    await restoreQueryCache(queryClient, kv, Date.now());
  } catch {
    // A broken saved cache only means the screens load from the server.
  }
  await outbox.load();
  startPersisting(queryClient, kv);
  // Ask the browser not to evict this data under storage pressure (best effort).
  if ('storage' in navigator && 'persist' in navigator.storage) {
    void navigator.storage.persist().catch(() => false);
  }
  kickSync();
}
