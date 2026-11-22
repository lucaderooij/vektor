import { describe, expect, it } from 'vitest';
import {
  createSyncRunner,
  syncOnce,
  toRequest,
  type EngineDeps,
  type SendResult,
} from './engine.ts';
import { newOp, type OpBody } from './ops.ts';
import { Outbox } from './outbox.ts';
import { memoryOpStore } from './storage.ts';

const W = '00000000-0000-4000-8000-000000000001';
const WE = '00000000-0000-4000-8000-0000000000a1';
const EX = '00000000-0000-4000-8000-0000000000e1';
const EX_SERVER = '00000000-0000-4000-8000-0000000000e9';
const S1 = '00000000-0000-4000-8000-0000000000b1';
const S2 = '00000000-0000-4000-8000-0000000000b2';

const start: OpBody = {
  type: 'startWorkout',
  workoutId: W,
  startedAt: '2026-11-22T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
};
const addSet = (setId: string): OpBody => ({
  type: 'addSet',
  workoutId: W,
  workoutExerciseId: WE,
  setId,
  weightKg: 80,
  reps: 8,
  rir: 2,
});

function setup(script: (path: string, method: string) => SendResult = () => ({ kind: 'ok' })) {
  const outbox = new Outbox(memoryOpStore());
  const sent: string[] = [];
  const bodies: unknown[] = [];
  let clock = 100;
  let refetchResult = true;
  let refetches = 0;
  const deps: EngineDeps = {
    outbox,
    send: (req) => {
      sent.push(`${req.method} ${req.path}`);
      bodies.push(req.body);
      return Promise.resolve(script(req.path, req.method));
    },
    findExerciseIdByName: (name) => Promise.resolve(name === 'Row' ? EX_SERVER : null),
    refetch: () => {
      refetches++;
      return Promise.resolve(refetchResult);
    },
    now: () => clock++,
  };
  return {
    outbox,
    deps,
    sent,
    bodies,
    refetches: () => refetches,
    failRefetch: () => (refetchResult = false),
  };
}

const statuses = (outbox: Outbox) => outbox.snapshot().ops.map((op) => op.status);

describe('syncOnce', () => {
  it('sends pending ops one at a time in seq order and marks them synced', async () => {
    const { outbox, deps, sent } = setup();
    await outbox.enqueue(start, addSet(S1), addSet(S2));
    // Refetch fails here so the synced ops stay visible to the assertion.
    deps.refetch = () => Promise.resolve(false);
    expect(await syncOnce(deps)).toBe('drained');
    expect(sent).toEqual([
      'POST /workouts',
      `POST /workout-exercises/${WE}/sets`,
      `POST /workout-exercises/${WE}/sets`,
    ]);
    expect(statuses(outbox)).toEqual(['synced', 'synced', 'synced']);
  });

  it('stops at the first retry and leaves that op and the rest pending', async () => {
    const { outbox, deps, sent, refetches } = setup((path) =>
      path.endsWith('/sets') ? { kind: 'retry' } : { kind: 'ok' },
    );
    await outbox.enqueue(start, addSet(S1), addSet(S2));
    expect(await syncOnce(deps)).toBe('blocked');
    expect(sent).toHaveLength(2);
    expect(statuses(outbox)).toEqual(['synced', 'pending', 'pending']);
    expect(refetches()).toBe(0);
  });

  it('treats 404 on deleteWorkout, removeWorkoutExercise and deleteSet as done', async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 404, code: 'not_found' }));
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(
      { type: 'deleteSet', workoutId: W, setId: S1 },
      { type: 'removeWorkoutExercise', workoutId: W, workoutExerciseId: WE },
      { type: 'deleteWorkout', workoutId: W },
    );
    await syncOnce(deps);
    expect(statuses(outbox)).toEqual(['synced', 'synced', 'synced']);
  });

  it('rejects other 4xx and carries on with the next op', async () => {
    const { outbox, deps, sent } = setup((path) =>
      path === '/workouts'
        ? { kind: 'refused', status: 409, code: 'workout_in_progress' }
        : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(start, addSet(S1));
    expect(await syncOnce(deps)).toBe('drained');
    expect(sent).toHaveLength(2);
    expect(statuses(outbox)).toEqual(['rejected', 'synced']);
    expect(outbox.snapshot().ops[0]?.rejectedCode).toBe('workout_in_progress');
  });

  it('on name_taken remaps later addWorkoutExercise ops to the existing exercise and marks the create synced', async () => {
    const { outbox, deps, bodies } = setup((path) =>
      path === '/exercises' ? { kind: 'refused', status: 409, code: 'name_taken' } : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(
      { type: 'createExercise', exerciseId: EX, name: 'Row' },
      {
        type: 'addWorkoutExercise',
        workoutId: W,
        workoutExerciseId: WE,
        exerciseId: EX,
        name: 'Row',
      },
    );
    await syncOnce(deps);
    expect(statuses(outbox)).toEqual(['synced', 'synced']);
    expect(bodies[1]).toEqual({ id: WE, exerciseId: EX_SERVER });
  });

  it('on name_taken with no match rejects the create', async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 409, code: 'name_taken' }));
    await outbox.enqueue({ type: 'createExercise', exerciseId: EX, name: 'Squat' });
    await syncOnce(deps);
    expect(statuses(outbox)).toEqual(['rejected']);
  });

  it('after draining, refetches and purges synced ops only when refetch succeeded', async () => {
    const kept = setup();
    kept.failRefetch();
    await kept.outbox.enqueue(start);
    await syncOnce(kept.deps);
    expect(kept.refetches()).toBe(1);
    expect(statuses(kept.outbox)).toEqual(['synced']);

    const purged = setup();
    await purged.outbox.enqueue(start, addSet(S1));
    await syncOnce(purged.deps);
    expect(purged.outbox.snapshot().ops).toEqual([]);
  });

  it('retries the refetch and purge on the next run when only synced ops are left', async () => {
    const { outbox, deps, sent } = setup();
    await outbox.enqueue(start);
    deps.refetch = () => Promise.resolve(false);
    await syncOnce(deps);
    deps.refetch = () => Promise.resolve(true);
    expect(await syncOnce(deps)).toBe('drained');
    expect(outbox.snapshot().ops).toEqual([]);
    expect(sent).toHaveLength(1);
  });

  it("returns 'idle' and does not refetch when nothing was pending", async () => {
    const { deps, refetches } = setup();
    expect(await syncOnce(deps)).toBe('idle');
    expect(refetches()).toBe(0);
  });
});

describe('toRequest', () => {
  const cases: [OpBody, string, unknown][] = [
    [
      start,
      'POST /workouts',
      {
        id: W,
        startedAt: '2026-11-22T08:00:00.000Z',
        timezone: 'Europe/Amsterdam',
      },
    ],
    [
      { type: 'finishWorkout', workoutId: W, endedAt: '2026-11-22T09:00:00.000Z' },
      `PATCH /workouts/${W}`,
      { endedAt: '2026-11-22T09:00:00.000Z' },
    ],
    [{ type: 'deleteWorkout', workoutId: W }, `DELETE /workouts/${W}`, undefined],
    [
      { type: 'createExercise', exerciseId: EX, name: 'Row' },
      'POST /exercises',
      { id: EX, name: 'Row' },
    ],
    [
      {
        type: 'addWorkoutExercise',
        workoutId: W,
        workoutExerciseId: WE,
        exerciseId: EX,
        name: 'Row',
      },
      `POST /workouts/${W}/exercises`,
      { id: WE, exerciseId: EX },
    ],
    [
      { type: 'removeWorkoutExercise', workoutId: W, workoutExerciseId: WE },
      `DELETE /workouts/${W}/exercises/${WE}`,
      undefined,
    ],
    [addSet(S1), `POST /workout-exercises/${WE}/sets`, { id: S1, weightKg: 80, reps: 8, rir: 2 }],
    [
      { type: 'updateSet', workoutId: W, setId: S1, patch: { reps: 10 } },
      `PATCH /sets/${S1}`,
      { reps: 10 },
    ],
    [{ type: 'deleteSet', workoutId: W, setId: S1 }, `DELETE /sets/${S1}`, undefined],
  ];

  it('maps every op type to its endpoint and body', () => {
    for (const [body, route, payload] of cases) {
      const req = toRequest(newOp(body));
      expect(`${req.method} ${req.path}`).toBe(route);
      expect(req.body).toEqual(payload);
    }
  });
});

describe('createSyncRunner', () => {
  it('never runs two syncs at once', async () => {
    const { outbox, deps } = setup();
    let inFlight = 0;
    let maxInFlight = 0;
    let sends = 0;
    deps.send = async () => {
      inFlight++;
      sends++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return { kind: 'ok' };
    };
    await outbox.enqueue(start);
    const runner = createSyncRunner(deps);
    runner.kick();
    runner.kick();
    await outbox.enqueue(addSet(S1));
    runner.kick();
    await expect.poll(() => runner.running()).toBe(false);
    expect(maxInFlight).toBe(1);
    expect(sends).toBe(2);
    expect(outbox.snapshot().pending).toBe(0);
  });

  it("reports each run's result", async () => {
    const { outbox, deps } = setup(() => ({ kind: 'retry' }));
    const results: string[] = [];
    await outbox.enqueue(start);
    const runner = createSyncRunner(deps, (result) => results.push(result));
    runner.kick();
    await expect.poll(() => runner.running()).toBe(false);
    expect(results).toEqual(['blocked']);
  });
});
