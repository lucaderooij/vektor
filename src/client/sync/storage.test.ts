import { describe, expect, it } from 'vitest';
import { newOp, type Op } from './ops.ts';
import {
  memoryKeyValue,
  memoryOpStore,
  reopening,
  type KeyValue,
  type OpStore,
} from './storage.ts';

const op = newOp({ type: 'deleteWorkout', workoutId: '00000000-0000-4000-8000-000000000001' });

/** A connection whose calls fail once `broken` is set, as WebKit's do after a lost connection. */
function connection(shared: { ops: OpStore; kv: KeyValue }) {
  const state = { broken: false };
  const guard =
    <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    (...args: A) =>
      state.broken ? Promise.reject(new Error('Connection lost')) : fn(...args);
  return {
    state,
    stores: {
      ops: {
        all: guard(() => shared.ops.all()),
        put: guard((o: Op) => shared.ops.put(o)),
        delete: guard((id: string) => shared.ops.delete(id)),
      },
      kv: {
        get: guard((key: string) => shared.kv.get(key)),
        set: guard((key: string, value: unknown) => shared.kv.set(key, value)),
      },
    },
  };
}

describe('reopening', () => {
  it('reopens the database once when a call fails, and retries it', async () => {
    const shared = { ops: memoryOpStore(), kv: memoryKeyValue() };
    const first = connection(shared);
    let opens = 0;
    const storage = await reopening(() => {
      opens++;
      return Promise.resolve(opens === 1 ? first.stores : connection(shared).stores);
    });
    expect(storage).not.toBeNull();
    first.state.broken = true;
    await storage?.ops.put(op);
    expect(await shared.ops.all()).toHaveLength(1);
    expect(opens).toBe(2);
  });

  it('gives up when the reopened database fails too', async () => {
    const shared = { ops: memoryOpStore(), kv: memoryKeyValue() };
    const storage = await reopening(() => {
      const c = connection(shared);
      c.state.broken = true;
      return Promise.resolve(c.stores);
    });
    await expect(storage?.kv.set('k', 1)).rejects.toThrow('Connection lost');
  });

  it('is null when the database cannot be opened at all', async () => {
    expect(await reopening(() => Promise.resolve(null))).toBeNull();
  });
});
