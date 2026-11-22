import { newOp, opSchema, type Op, type OpBody } from './ops.ts';
import type { OpStore } from './storage.ts';

export interface OutboxSnapshot {
  /** Pending, synced (until purged) and rejected ops, in creation order. */
  ops: Op[];
  pending: number;
  rejected: number;
}

/**
 * The changes made on this device, persisted one record per op. Every change is written to
 * the store before anyone is told about it, so a change the screen shows survives the app
 * being closed.
 */
export class Outbox {
  readonly #store: OpStore;
  #ops: Op[] = [];
  #snapshot: OutboxSnapshot = { ops: [], pending: 0, rejected: 0 };
  readonly #listeners = new Set<() => void>();

  constructor(store: OpStore) {
    this.#store = store;
  }

  /** Reads the store, adding ops other tabs wrote. Records that aren't valid ops are dropped. */
  async load(): Promise<void> {
    const stored = new Map<string, Op>();
    for (const record of await this.#store.all()) {
      const parsed = opSchema.safeParse(record);
      if (parsed.success) stored.set(parsed.data.opId, parsed.data);
    }
    const known = new Set(this.#ops.map((op) => op.opId));
    const added = [...stored.values()].filter((op) => !known.has(op.opId));
    if (added.length > 0) this.#set([...this.#ops, ...added]);
  }

  async enqueue(...bodies: OpBody[]): Promise<Op[]> {
    const ops = bodies.map((body) => newOp(body));
    for (const op of ops) await this.#store.put(op);
    this.#set([...this.#ops, ...ops]);
    return ops;
  }

  async markSynced(opId: string, at: number): Promise<void> {
    await this.#update(opId, (op) => ({ ...op, status: 'synced', syncedAt: at }));
  }

  async markRejected(opId: string, code: string): Promise<void> {
    await this.#update(opId, (op) => ({ ...op, status: 'rejected', rejectedCode: code }));
  }

  /** After an exercise create turned out to exist already: point later adds at the real one. */
  async replaceExerciseId(fromId: string, toId: string): Promise<void> {
    const targets = this.#ops.filter(
      (op) =>
        op.status === 'pending' && op.type === 'addWorkoutExercise' && op.exerciseId === fromId,
    );
    for (const op of targets) {
      await this.#update(op.opId, (o) =>
        o.type === 'addWorkoutExercise' ? { ...o, exerciseId: toId } : o,
      );
    }
  }

  /** Drops synced ops whose effect the refetched server data now shows. */
  async purgeSynced(before: number): Promise<void> {
    await this.#remove((op) => op.status === 'synced' && (op.syncedAt ?? 0) < before);
  }

  async dismissRejected(): Promise<void> {
    await this.#remove((op) => op.status === 'rejected');
  }

  snapshot(): OutboxSnapshot {
    return this.#snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  async #update(opId: string, change: (op: Op) => Op): Promise<void> {
    const current = this.#ops.find((op) => op.opId === opId);
    if (!current) return;
    const next = change(current);
    await this.#store.put(next);
    this.#set(this.#ops.map((op) => (op.opId === opId ? next : op)));
  }

  async #remove(match: (op: Op) => boolean): Promise<void> {
    const gone = this.#ops.filter(match);
    if (gone.length === 0) return;
    for (const op of gone) await this.#store.delete(op.opId);
    const ids = new Set(gone.map((op) => op.opId));
    this.#set(this.#ops.filter((op) => !ids.has(op.opId)));
  }

  #set(ops: Op[]): void {
    this.#ops = [...ops].sort((a, b) => a.seq - b.seq);
    this.#snapshot = {
      ops: this.#ops,
      pending: this.#ops.filter((op) => op.status === 'pending').length,
      rejected: this.#ops.filter((op) => op.status === 'rejected').length,
    };
    for (const listener of this.#listeners) listener();
  }
}
