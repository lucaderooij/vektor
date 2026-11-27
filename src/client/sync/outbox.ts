import { isQuiet, newOp, opSchema, type Op, type OpBody } from './ops.ts';
import type { OpStore } from './storage.ts';

export interface OutboxSnapshot {
  /** Pending, synced (until purged) and rejected ops, in creation order. */
  ops: Op[];
  /** Pending and rejected ops the user made; quiet ops (`isQuiet`) are not counted. */
  pending: number;
  rejected: number;
}

/** Ops that name an exercise they didn't make. */
const usesExercise = (op: Op) =>
  op.type === 'addWorkoutExercise' ||
  op.type === 'addRoutineExercise' ||
  op.type === 'setFavourite' ||
  op.type === 'setLoad';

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

  /**
   * Reads the store, which is the truth: other tabs add ops there, and mark, purge or dismiss
   * them. Records that aren't valid ops are dropped.
   */
  async load(): Promise<void> {
    const stored: Op[] = [];
    for (const record of await this.#store.all()) {
      const parsed = opSchema.safeParse(record);
      if (parsed.success) stored.push(parsed.data);
    }
    stored.sort((a, b) => a.seq - b.seq);
    if (JSON.stringify(stored) !== JSON.stringify(this.#ops)) this.#set(stored);
  }

  async enqueue(...bodies: OpBody[]): Promise<Op[]> {
    // Always after every known op, also if the clock went back since.
    let last = this.#ops.at(-1)?.seq ?? 0;
    const ops = bodies.map((body) => {
      const op = newOp(body);
      if (op.seq <= last) op.seq = last + 1;
      last = op.seq;
      return op;
    });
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

  /** Counts a 5xx answer to this op; returns how many there have been. */
  async markServerError(opId: string): Promise<number> {
    await this.#update(opId, (op) => ({ ...op, serverErrors: (op.serverErrors ?? 0) + 1 }));
    return this.#ops.find((op) => op.opId === opId)?.serverErrors ?? 0;
  }

  /** After an exercise create turned out to exist already: point later ops at the real one. */
  async replaceExerciseId(fromId: string, toId: string): Promise<void> {
    for (const op of this.#ops) {
      if (op.status !== 'pending' || !usesExercise(op) || op.exerciseId !== fromId) continue;
      await this.#update(op.opId, (o) => (usesExercise(o) ? { ...o, exerciseId: toId } : o));
    }
  }

  /** After a start turned out to clash with the server's workout in progress: use that one. */
  async replaceWorkoutId(fromId: string, toId: string): Promise<void> {
    const targets = this.#ops.filter(
      (op) => op.status === 'pending' && 'workoutId' in op && op.workoutId === fromId,
    );
    for (const op of targets) {
      await this.#update(op.opId, (o) => ('workoutId' in o ? { ...o, workoutId: toId } : o));
    }
  }

  /** Removes one op whose effect needs no replay (it was folded into another). */
  async discard(opId: string): Promise<void> {
    await this.#remove((op) => op.opId === opId);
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
      pending: this.#ops.filter((op) => op.status === 'pending' && !isQuiet(op)).length,
      rejected: this.#ops.filter((op) => op.status === 'rejected' && !isQuiet(op)).length,
    };
    for (const listener of this.#listeners) listener();
  }
}
