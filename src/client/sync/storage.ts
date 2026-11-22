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
