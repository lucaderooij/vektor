import type { Op } from './ops.ts';
import type { KeyValue, OpStore } from './storage.ts';

const DB_NAME = 'vektor';
const DB_VERSION = 1;
const OPS = 'ops';
const KV = 'kv';

function promised<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    };
  });
}

/** Runs one request in its own transaction and resolves once the transaction has committed. */
function run<T>(
  db: IDBDatabase,
  store: string,
  mode: IDBTransactionMode,
  make: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = make(tx.objectStore(store));
    tx.oncomplete = () => {
      resolve(request.result);
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

/** The outbox and the saved query cache in IndexedDB; null when it can't be opened. */
export async function openIdb(): Promise<{ ops: OpStore; kv: KeyValue } | null> {
  if (typeof indexedDB === 'undefined') return null;
  let db: IDBDatabase;
  try {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const upgrading = request.result;
      if (!upgrading.objectStoreNames.contains(OPS)) {
        upgrading.createObjectStore(OPS, { keyPath: 'opId' });
      }
      if (!upgrading.objectStoreNames.contains(KV)) upgrading.createObjectStore(KV);
    };
    db = await promised(request);
  } catch {
    return null;
  }

  return {
    ops: {
      all: () => run(db, OPS, 'readonly', (s) => s.getAll() as IDBRequest<unknown[]>),
      put: async (op: Op) => {
        await run(db, OPS, 'readwrite', (s) => s.put(op));
      },
      delete: async (opId: string) => {
        await run(db, OPS, 'readwrite', (s) => s.delete(opId));
      },
    },
    kv: {
      get: (key) => run(db, KV, 'readonly', (s) => s.get(key) as IDBRequest<unknown>),
      set: async (key, value) => {
        await run(db, KV, 'readwrite', (s) => s.put(value, key));
      },
    },
  };
}
