import { exerciseListSchema } from '../../shared/exercises.ts';
import { activeWorkoutSchema } from '../../shared/workouts.ts';
import { apiRequest } from '../api/request.ts';
import { bodyEntriesQuery } from '../features/body/queries.ts';
import { routinesQuery } from '../features/routines/queries.ts';
import { activeWorkoutQuery } from '../features/workouts/queries.ts';
import { queryClient } from '../queryClient.ts';
import { createSyncRunner, httpSend } from './engine.ts';
import { openIdb } from './idb.ts';
import { Outbox } from './outbox.ts';
import { restoreQueryCache, startPersisting } from './persist.ts';
import { createRefetch } from './refetch.ts';
import type { Op } from './ops.ts';
import { memoryKeyValue, memoryOpStore, reopening, type OpStore } from './storage.ts';

// Memory until IndexedDB is open; changes made in between are copied over.
let opStore: OpStore = memoryOpStore();
const store: OpStore = {
  all: () => opStore.all(),
  put: (op) => opStore.put(op),
  delete: (opId) => opStore.delete(opId),
};

export const outbox = new Outbox(store);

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
    refetch: createRefetch(queryClient, {
      workouts: activeWorkoutQuery,
      routines: routinesQuery,
      bodyEntries: bodyEntriesQuery,
    }),
    now: () => Date.now(),
  },
  (result) => {
    // A sync just learned whether the server answers: recheck now, so the connection notice
    // agrees ("Can't reach Vektor" rather than "Syncing", and gone once it's back).
    // A check in flight goes on when nothing came through: restarted at every retry, one that
    // gets no answer would never finish.
    if (result === 'idle') return;
    void queryClient.invalidateQueries(
      { queryKey: ['health'] },
      { cancelRefetch: result === 'drained' },
    );
  },
);

/** Ask for a sync now; harmless when one is running or nothing is pending. */
export function kickSync(): void {
  runner.kick();
}

export type StorageState = 'opening' | 'device' | 'memory';
let storageState: StorageState = 'opening';
const storageListeners = new Set<() => void>();

/** Where changes are kept: on the device, or (IndexedDB unavailable) only in memory. */
export const storage = {
  state: (): StorageState => storageState,
  subscribe: (listener: () => void): (() => void) => {
    storageListeners.add(listener);
    return () => {
      storageListeners.delete(listener);
    };
  },
};

function setStorageState(next: StorageState) {
  storageState = next;
  for (const listener of storageListeners) listener();
}

const OPEN_TIMEOUT_MS = 3000;

/** Opens storage, restores the saved cache and outbox, and starts syncing. */
export async function initSync(): Promise<void> {
  // WebKit's IndexedDB open can hang: after a few seconds, carry on in memory.
  const idb = await Promise.race([
    reopening(openIdb).catch(() => null),
    new Promise<null>((resolve) =>
      setTimeout(() => {
        resolve(null);
      }, OPEN_TIMEOUT_MS),
    ),
  ]);
  const kv = idb?.kv ?? memoryKeyValue();
  if (idb) {
    // Switch first, so a change made during the copy goes straight to the device.
    const early = opStore;
    opStore = idb.ops;
    for (const record of await early.all()) await idb.ops.put(record as Op);
  }
  setStorageState(idb ? 'device' : 'memory');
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
