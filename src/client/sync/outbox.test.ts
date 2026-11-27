import { describe, expect, it } from 'vitest';
import type { OpBody } from './ops.ts';
import { Outbox } from './outbox.ts';
import { memoryOpStore } from './storage.ts';

const W = '00000000-0000-4000-8000-000000000001';
const WE = '00000000-0000-4000-8000-0000000000a1';
const EX_OLD = '00000000-0000-4000-8000-0000000000e1';
const EX_NEW = '00000000-0000-4000-8000-0000000000e2';

const start: OpBody = {
  type: 'startWorkout',
  workoutId: W,
  startedAt: '2026-11-22T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
};
const set = (setId: string): OpBody => ({
  type: 'addSet',
  workoutId: W,
  workoutExerciseId: WE,
  setId,
  weightKg: 80,
  reps: 8,
  rir: null,
});
const S1 = '00000000-0000-4000-8000-0000000000b1';
const S2 = '00000000-0000-4000-8000-0000000000b2';

describe('Outbox', () => {
  it('enqueue persists before notifying, and a new Outbox on the same store loads the ops in seq order', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    let storedAtNotify = -1;
    outbox.subscribe(() => {
      void store.all().then((all) => (storedAtNotify = all.length));
    });
    await outbox.enqueue(start, set(S1));
    await outbox.enqueue(set(S2));
    await Promise.resolve();
    expect(storedAtNotify).toBe(3);

    const reopened = new Outbox(store);
    await reopened.load();
    const ops = reopened.snapshot().ops;
    expect(ops.map((op) => op.type)).toEqual(['startWorkout', 'addSet', 'addSet']);
    expect(ops.map((op) => (op.type === 'addSet' ? op.setId : null))).toEqual([null, S1, S2]);
    expect(reopened.snapshot().pending).toBe(3);
  });

  it('load merges ops written by another tab without duplicating', async () => {
    const store = memoryOpStore();
    const a = new Outbox(store);
    const b = new Outbox(store);
    await a.enqueue(start);
    await b.enqueue(set(S1));
    await a.load();
    await a.load();
    expect(a.snapshot().ops).toHaveLength(2);
  });

  it('load drops records that fail opSchema', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    await outbox.enqueue(start);
    await store.put({ opId: 'not-a-uuid', type: 'nonsense' } as never);
    const reopened = new Outbox(store);
    await reopened.load();
    expect(reopened.snapshot().ops).toHaveLength(1);
  });

  it('markSynced/markRejected update status and the snapshot counts', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    const [a, b] = await outbox.enqueue(start, set(S1));
    await outbox.markSynced(a?.opId ?? '', 5);
    await outbox.markRejected(b?.opId ?? '', 'not_found');
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
    expect(outbox.snapshot().ops[0]).toMatchObject({ status: 'synced', syncedAt: 5 });
    expect(outbox.snapshot().ops[1]).toMatchObject({
      status: 'rejected',
      rejectedCode: 'not_found',
    });
    const reopened = new Outbox(store);
    await reopened.load();
    expect(reopened.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });

  it('purgeSynced removes only synced ops older than the cut-off', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    const [a, b] = await outbox.enqueue(start, set(S1));
    await outbox.enqueue(set(S2));
    await outbox.markSynced(a?.opId ?? '', 10);
    await outbox.markSynced(b?.opId ?? '', 30);
    await outbox.purgeSynced(20);
    expect(outbox.snapshot().ops.map((op) => op.status)).toEqual(['synced', 'pending']);
    expect(await store.all()).toHaveLength(2);
  });

  it('dismissRejected deletes rejected ops from the store', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    const [a] = await outbox.enqueue(start, set(S1));
    await outbox.markRejected(a?.opId ?? '', 'workout_in_progress');
    await outbox.dismissRejected();
    expect(outbox.snapshot()).toMatchObject({ rejected: 0, pending: 1 });
    expect(await store.all()).toHaveLength(1);
  });

  it('replaceExerciseId rewrites only pending addWorkoutExercise ops', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    const add: OpBody = {
      type: 'addWorkoutExercise',
      workoutId: W,
      workoutExerciseId: WE,
      exerciseId: EX_OLD,
      name: 'Row',
    };
    const [synced] = await outbox.enqueue(add);
    await outbox.markSynced(synced?.opId ?? '', 1);
    const plannedSets = [{ id: S1, weightKg: null, reps: 8, rir: 2 }];
    await outbox.enqueue({
      ...add,
      workoutExerciseId: '00000000-0000-4000-8000-0000000000a2',
      plannedSets,
    });
    await outbox.replaceExerciseId(EX_OLD, EX_NEW);
    const ids = outbox
      .snapshot()
      .ops.map((op) => (op.type === 'addWorkoutExercise' ? op.exerciseId : null));
    expect(ids).toEqual([EX_OLD, EX_NEW]);
    const reopened = new Outbox(store);
    await reopened.load();
    expect(reopened.snapshot().ops.at(-1)).toMatchObject({
      exerciseId: EX_NEW,
      plannedSets,
    });
  });

  it('replaceExerciseId rewrites pending addRoutineExercise ops too', async () => {
    const outbox = new Outbox(memoryOpStore());
    await outbox.enqueue({
      type: 'addRoutineExercise',
      routineId: W,
      routineExerciseId: WE,
      exerciseId: EX_OLD,
      name: 'Row',
      sets: [{ id: S1, weightKg: null, reps: 8, rir: null }],
    });
    await outbox.replaceExerciseId(EX_OLD, EX_NEW);
    expect(outbox.snapshot().ops).toMatchObject([
      { type: 'addRoutineExercise', exerciseId: EX_NEW },
    ]);
  });

  it('keeps favourites chosen and taken off when the app is reopened', async () => {
    const store = memoryOpStore();
    await new Outbox(store).enqueue(
      { type: 'setFavourite', exerciseId: EX_OLD, favourite: true },
      { type: 'setFavourite', exerciseId: EX_NEW, favourite: false },
    );
    const reopened = new Outbox(store);
    await reopened.load();
    expect(reopened.snapshot().ops).toMatchObject([
      { exerciseId: EX_OLD, favourite: true },
      { exerciseId: EX_NEW, favourite: false },
    ]);
  });

  it('replaceExerciseId rewrites pending setFavourite ops too', async () => {
    const outbox = new Outbox(memoryOpStore());
    await outbox.enqueue(
      { type: 'setFavourite', exerciseId: EX_OLD, favourite: true },
      { type: 'setFavourite', exerciseId: W, favourite: false },
    );
    await outbox.replaceExerciseId(EX_OLD, EX_NEW);
    expect(outbox.snapshot().ops).toMatchObject([
      { type: 'setFavourite', exerciseId: EX_NEW, favourite: true },
      { type: 'setFavourite', exerciseId: W, favourite: false },
    ]);
  });

  it('replaceExerciseId rewrites pending setLoad ops too', async () => {
    const outbox = new Outbox(memoryOpStore());
    await outbox.enqueue({ type: 'setLoad', exerciseId: EX_OLD, load: { kind: 'weights' } });
    await outbox.replaceExerciseId(EX_OLD, EX_NEW);
    expect(outbox.snapshot().ops).toMatchObject([{ type: 'setLoad', exerciseId: EX_NEW }]);
  });

  it('snapshot keeps its identity when nothing changed', async () => {
    const outbox = new Outbox(memoryOpStore());
    await outbox.enqueue(start);
    const first = outbox.snapshot();
    expect(outbox.snapshot()).toBe(first);
    await outbox.load();
    expect(outbox.snapshot()).toBe(first);
    await outbox.enqueue(set(S1));
    expect(outbox.snapshot()).not.toBe(first);
  });

  it('load takes statuses and removals from the store, where other tabs record them', async () => {
    const store = memoryOpStore();
    const a = new Outbox(store);
    const b = new Outbox(store);
    const [op] = await a.enqueue(set(S1));
    await b.load();
    await b.markSynced(op?.opId ?? '', 1);
    await b.purgeSynced(2);
    await a.load();
    expect(a.snapshot().ops).toEqual([]);

    const [other] = await a.enqueue(set(S2));
    await b.load();
    await b.markRejected(other?.opId ?? '', 'not_found');
    await a.load();
    expect(a.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });

  it('discard removes one op from memory and the store', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    const [first] = await outbox.enqueue(start, set(S1));
    await outbox.discard(first?.opId ?? '');
    expect(outbox.snapshot().ops.map((op) => op.type)).toEqual(['addSet']);
    expect(await store.all()).toHaveLength(1);
  });

  it('replaceWorkoutId points pending ops of one workout at another', async () => {
    const OTHER = '00000000-0000-4000-8000-000000000009';
    const outbox = new Outbox(memoryOpStore());
    await outbox.enqueue(set(S1), {
      type: 'finishWorkout',
      workoutId: W,
      endedAt: '2026-11-22T09:00:00.000Z',
    });
    await outbox.replaceWorkoutId(W, OTHER);
    expect(outbox.snapshot().ops.map((op) => ('workoutId' in op ? op.workoutId : null))).toEqual([
      OTHER,
      OTHER,
    ]);
  });

  it('keeps creation order even when the clock goes back', async () => {
    const store = memoryOpStore();
    const outbox = new Outbox(store);
    await outbox.enqueue(start);
    const realNow = Date.now;
    Date.now = () => realNow() - 60_000;
    try {
      await outbox.enqueue(set(S1));
    } finally {
      Date.now = realNow;
    }
    expect(outbox.snapshot().ops.map((op) => op.type)).toEqual(['startWorkout', 'addSet']);
  });
});

describe('quiet ops (the automatic timezone)', () => {
  const tokyo: OpBody = { type: 'setTimezone', timezone: 'Asia/Tokyo' };

  it('are kept and replayed, but left out of the pending and rejected counts', async () => {
    const outbox = new Outbox(memoryOpStore());
    const [quiet, loud] = await outbox.enqueue(tokyo, start);
    expect(outbox.snapshot()).toMatchObject({ pending: 1, rejected: 0 });
    expect(outbox.snapshot().ops).toHaveLength(2);
    await outbox.markRejected(quiet?.opId ?? '', 'invalid_input');
    await outbox.markRejected(loud?.opId ?? '', 'invalid_input');
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });
});
