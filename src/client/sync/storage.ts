import type { Op } from './ops.ts';

/** Where the outbox keeps its ops: one record per op, so tabs never overwrite each other. */
export interface OpStore {
  /** Every stored record, unvalidated. */
  all(): Promise<unknown[]>;
  put(op: Op): Promise<void>;
  delete(opId: string): Promise<void>;
}

/** Small values such as the saved query cache. */
export interface KeyValue {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

/** In memory, copying like IndexedDB does. Used in tests and when IndexedDB is unavailable. */
export function memoryOpStore(): OpStore {
  const records = new Map<string, unknown>();
  return {
    all: () => Promise.resolve([...records.values()].map((r) => structuredClone(r))),
    put: (op) => {
      records.set(op.opId, structuredClone(op));
      return Promise.resolve();
    },
    delete: (opId) => {
      records.delete(opId);
      return Promise.resolve();
    },
  };
}

export function memoryKeyValue(): KeyValue {
  const values = new Map<string, unknown>();
  return {
    get: (key) => Promise.resolve(structuredClone(values.get(key))),
    set: (key, value) => {
      values.set(key, structuredClone(value));
      return Promise.resolve();
    },
  };
}

interface Storage {
  ops: OpStore;
  kv: KeyValue;
}

/**
 * Storage that survives a dropped database connection (WebKit loses it after the app has been
 * in the background): a failed call reopens the database once and is tried again.
 */
export async function reopening(open: () => Promise<Storage | null>): Promise<Storage | null> {
  let current = await open();
  if (current === null) return null;

  async function call<R>(run: (s: Storage) => Promise<R>): Promise<R> {
    const used = current;
    if (used === null) throw new Error('Storage is not available');
    try {
      return await run(used);
    } catch {
      // Another call may have reopened it already.
      if (current === used) current = await open();
      if (current === null) throw new Error('Storage could not be reopened');
      return run(current);
    }
  }

  return {
    ops: {
      all: () => call((s) => s.ops.all()),
      put: (op) => call((s) => s.ops.put(op)),
      delete: (opId) => call((s) => s.ops.delete(opId)),
    },
    kv: {
      get: (key) => call((s) => s.kv.get(key)),
      set: (key, value) => call((s) => s.kv.set(key, value)),
    },
  };
}
