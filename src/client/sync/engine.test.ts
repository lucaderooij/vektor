import { describe, expect, it } from 'vitest';
import {
  classify,
  createSyncRunner,
  MAX_SERVER_ERRORS,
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
const W_SERVER = '00000000-0000-4000-8000-000000000099';
const S1 = '00000000-0000-4000-8000-0000000000b1';
const S2 = '00000000-0000-4000-8000-0000000000b2';

const R = '00000000-0000-4000-8000-0000000000c1';
const planned = { id: S1, weightKg: null, reps: 8, rir: 2 };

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
    findActiveWorkoutId: () => Promise.resolve(W_SERVER),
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

  it('treats 404 on deleting a routine or its exercise as done, on other routine changes as refused', async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 404, code: 'not_found' }));
    await outbox.enqueue(
      { type: 'removeRoutineExercise', routineId: R, routineExerciseId: WE },
      { type: 'deleteRoutine', routineId: R },
    );
    await syncOnce(deps);
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 0 });

    await outbox.enqueue({ type: 'updateRoutine', routineId: R, patch: { name: 'Push' } });
    await syncOnce(deps);
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });

  it('puts and deletes favourites; without a body', async () => {
    const { outbox, deps, sent, bodies } = setup();
    await outbox.enqueue(
      { type: 'setFavourite', exerciseId: EX, favourite: true },
      { type: 'setFavourite', exerciseId: EX, favourite: false },
    );
    await syncOnce(deps);
    expect(sent).toEqual([`PUT /exercises/${EX}/favourite`, `DELETE /exercises/${EX}/favourite`]);
    expect(bodies).toEqual([undefined, undefined]);
  });

  it('puts an exercise load with its body', async () => {
    const { outbox, deps, sent, bodies } = setup();
    const load = { kind: 'bodyweight', sharePct: 64, origin: 'study', studyRow: 'pushUp' } as const;
    await outbox.enqueue({ type: 'setLoad', exerciseId: EX, load });
    await syncOnce(deps);
    expect(sent).toEqual([`PUT /exercises/${EX}/load`]);
    expect(bodies).toEqual([load]);
  });

  it('reports a load for an exercise deleted on another device, not re-created', async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 404, code: 'not_found' }));
    await outbox.enqueue({ type: 'setLoad', exerciseId: EX, load: { kind: 'weights' } });
    await syncOnce(deps);
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });

  it('reports a favourite the server refuses: three were chosen on another device', async () => {
    const { outbox, deps } = setup(() => ({
      kind: 'refused',
      status: 409,
      code: 'too_many_favourites',
    }));
    await outbox.enqueue({ type: 'setFavourite', exerciseId: EX, favourite: true });
    await syncOnce(deps);
    expect(outbox.snapshot()).toMatchObject({ pending: 0, rejected: 1 });
  });

  it('rejects other 4xx and carries on with the next op', async () => {
    const { outbox, deps, sent } = setup((path) =>
      path === '/workouts' ? { kind: 'refused', status: 409, code: 'id_conflict' } : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(start, addSet(S1));
    expect(await syncOnce(deps)).toBe('drained');
    expect(sent).toHaveLength(2);
    expect(statuses(outbox)).toEqual(['rejected', 'synced']);
    expect(outbox.snapshot().ops[0]?.rejectedCode).toBe('id_conflict');
  });

  it('on name_taken remaps later addWorkoutExercise ops to the existing exercise and drops the create', async () => {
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
    // The create is folded into the existing exercise: nothing left to show or replay.
    expect(outbox.snapshot().ops.map((op) => op.type)).toEqual(['addWorkoutExercise']);
    expect(statuses(outbox)).toEqual(['synced']);
    expect(bodies[1]).toEqual({ id: WE, exerciseId: EX_SERVER });
  });

  it('on name_taken with no match rejects the create', async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 409, code: 'name_taken' }));
    await outbox.enqueue({ type: 'createExercise', exerciseId: EX, name: 'Squat' });
    await syncOnce(deps);
    expect(statuses(outbox)).toEqual(['rejected']);
  });

  it('an exercise the server already has under its own id stays until refetched', async () => {
    const own = setup((_path, method) =>
      method === 'POST' ? { kind: 'refused', status: 409, code: 'name_taken' } : { kind: 'ok' },
    );
    own.deps.findExerciseIdByName = () => Promise.resolve(EX);
    own.failRefetch();
    await own.outbox.enqueue({ type: 'createExercise', exerciseId: EX, name: 'Row' });

    expect(await syncOnce(own.deps)).toBe('drained');

    // The cached list may not have it yet, so the change must keep showing it.
    expect(statuses(own.outbox)).toEqual(['synced']);
    expect(own.refetches()).toBe(1);
  });

  it('refetches when an exercise was folded into one made elsewhere', async () => {
    const folded = setup((_path, method) =>
      method === 'POST' ? { kind: 'refused', status: 409, code: 'name_taken' } : { kind: 'ok' },
    );
    await folded.outbox.enqueue({ type: 'createExercise', exerciseId: EX, name: 'Row' });

    expect(await syncOnce(folded.deps)).toBe('drained');

    expect(folded.outbox.snapshot().ops).toEqual([]);
    expect(folded.refetches()).toBe(1);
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

  it('refetches for the synced ops only', async () => {
    const { outbox, deps } = setup((path) =>
      path === '/workouts' ? { kind: 'ok' } : { kind: 'refused', status: 404, code: 'not_found' },
    );
    const asked: string[][] = [];
    deps.refetch = (synced) => {
      asked.push(synced.map((op) => op.type));
      return Promise.resolve(true);
    };
    await outbox.enqueue(start, addSet(S1));
    await syncOnce(deps);
    expect(asked).toEqual([['startWorkout']]);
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

  it('refetches after a refusal, so the screens show what the server has instead', async () => {
    const { outbox, deps, refetches } = setup(() => ({
      kind: 'refused',
      status: 404,
      code: 'not_found',
    }));
    await outbox.enqueue({ type: 'updateRoutine', routineId: R, patch: { name: 'Push' } });
    expect(await syncOnce(deps)).toBe('drained');
    expect(statuses(outbox)).toEqual(['rejected']);
    expect(refetches()).toBe(1);
    // Once: the refused change waits for the user, not for the server.
    expect(await syncOnce(deps)).toBe('idle');
    expect(refetches()).toBe(1);
  });

  it("returns 'idle' and does not refetch when nothing was pending", async () => {
    const { deps, refetches } = setup();
    expect(await syncOnce(deps)).toBe('idle');
    expect(refetches()).toBe(0);
  });

  it("on workout_in_progress continues the server's workout in progress instead of losing the session", async () => {
    const { outbox, deps, sent } = setup((path) =>
      path === '/workouts'
        ? { kind: 'refused', status: 409, code: 'workout_in_progress' }
        : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(start, addSet(S1), {
      type: 'finishWorkout',
      workoutId: W,
      endedAt: '2026-11-22T09:00:00.000Z',
    });
    await syncOnce(deps);
    expect(sent).toEqual([
      'POST /workouts',
      `POST /workout-exercises/${WE}/sets`,
      `PATCH /workouts/${W_SERVER}`,
    ]);
    // The start now stands for the server's workout, so screens keep showing it until a refetch.
    expect(outbox.snapshot().ops.map((op) => ('workoutId' in op ? op.workoutId : null))).toEqual([
      W_SERVER,
      W_SERVER,
      W_SERVER,
    ]);
    expect(statuses(outbox)).toEqual(['synced', 'synced', 'synced']);
  });

  it("on workout_in_progress adds a planned workout's exercises to the server's workout", async () => {
    const { outbox, deps, sent, bodies } = setup((path) =>
      path === '/workouts'
        ? { kind: 'refused', status: 409, code: 'workout_in_progress' }
        : { kind: 'ok' },
    );
    await outbox.enqueue(
      { ...start, routine: { id: R, name: 'Push' } },
      {
        type: 'addWorkoutExercise',
        workoutId: W,
        workoutExerciseId: WE,
        exerciseId: EX,
        name: 'Row',
        plannedSets: [planned],
      },
      addSet(S2),
    );
    await syncOnce(deps);
    expect(sent.slice(1)).toEqual([
      `POST /workouts/${W_SERVER}/exercises`,
      `POST /workout-exercises/${WE}/sets`,
    ]);
    expect(bodies[1]).toMatchObject({ plannedSets: [planned] });
    expect(outbox.snapshot().rejected).toBe(0);
  });

  it('on workout_in_progress with no workout in progress after all, tries the start again later', async () => {
    const { outbox, deps } = setup(() => ({
      kind: 'refused',
      status: 409,
      code: 'workout_in_progress',
    }));
    deps.findActiveWorkoutId = () => Promise.resolve(null);
    await outbox.enqueue(start);
    expect(await syncOnce(deps)).toBe('blocked');
    expect(statuses(outbox)).toEqual(['pending']);
  });

  it(`stops on a server error, and rejects the op after ${String(MAX_SERVER_ERRORS)} of them`, async () => {
    const { outbox, deps } = setup((path) =>
      path === '/workouts' ? { kind: 'refused', status: 500, code: 'internal' } : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue(start, addSet(S1));
    for (let i = 1; i < MAX_SERVER_ERRORS; i++) {
      expect(await syncOnce(deps)).toBe('blocked');
      expect(statuses(outbox)).toEqual(['pending', 'pending']);
    }
    expect(await syncOnce(deps)).toBe('drained');
    expect(statuses(outbox)).toEqual(['rejected', 'synced']);
  });

  it('drops a refused timezone instead of asking the user about it', async () => {
    const { outbox, deps, sent } = setup((path) =>
      path === '/settings'
        ? { kind: 'refused', status: 400, code: 'invalid_input' }
        : { kind: 'ok' },
    );
    deps.refetch = () => Promise.resolve(false);
    await outbox.enqueue({ type: 'setTimezone', timezone: 'Asia/Tokyo' }, start);
    expect(await syncOnce(deps)).toBe('drained');
    expect(sent).toEqual(['PATCH /settings', 'POST /workouts']);
    expect(outbox.snapshot().ops.map((op) => op.type)).toEqual(['startWorkout']);
  });

  it(`drops a timezone after ${String(MAX_SERVER_ERRORS)} server errors too`, async () => {
    const { outbox, deps } = setup(() => ({ kind: 'refused', status: 500, code: 'internal' }));
    await outbox.enqueue({ type: 'setTimezone', timezone: 'Asia/Tokyo' });
    for (let i = 1; i < MAX_SERVER_ERRORS; i++) expect(await syncOnce(deps)).toBe('blocked');
    expect(await syncOnce(deps)).toBe('idle');
    expect(outbox.snapshot().ops).toEqual([]);
  });
});

describe('classify', () => {
  it('retries when the server could not be reached, timed out or asked to slow down', () => {
    expect(classify(0, 'network')).toEqual({ kind: 'retry' });
    expect(classify(408, 'unknown')).toEqual({ kind: 'retry' });
    expect(classify(429, 'unknown')).toEqual({ kind: 'retry' });
  });

  it('passes other answers on as refusals with their code', () => {
    expect(classify(404, 'not_found')).toEqual({ kind: 'refused', status: 404, code: 'not_found' });
    expect(classify(503, 'unknown')).toEqual({ kind: 'refused', status: 503, code: 'unknown' });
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
      { ...start, routine: { id: R, name: 'Push' } },
      'POST /workouts',
      {
        id: W,
        startedAt: '2026-11-22T08:00:00.000Z',
        timezone: 'Europe/Amsterdam',
        routine: { id: R, name: 'Push' },
      },
    ],
    [
      {
        type: 'addWorkoutExercise',
        workoutId: W,
        workoutExerciseId: WE,
        exerciseId: EX,
        name: 'Row',
        plannedSets: [planned],
      },
      `POST /workouts/${W}/exercises`,
      { id: WE, exerciseId: EX, plannedSets: [planned] },
    ],
    [
      { type: 'removeWorkoutExercise', workoutId: W, workoutExerciseId: WE },
      `DELETE /workouts/${W}/exercises/${WE}`,
      undefined,
    ],
    [
      { type: 'createRoutine', routineId: R, name: 'Push' },
      'POST /routines',
      { id: R, name: 'Push' },
    ],
    [
      { type: 'updateRoutine', routineId: R, patch: { schedule: { kind: 'none' } } },
      `PATCH /routines/${R}`,
      { schedule: { kind: 'none' } },
    ],
    [{ type: 'deleteRoutine', routineId: R }, `DELETE /routines/${R}`, undefined],
    [
      {
        type: 'addRoutineExercise',
        routineId: R,
        routineExerciseId: WE,
        exerciseId: EX,
        name: 'Row',
        sets: [planned],
      },
      `POST /routines/${R}/exercises`,
      { id: WE, exerciseId: EX, sets: [planned] },
    ],
    [
      { type: 'setPlannedSets', routineId: R, routineExerciseId: WE, sets: [planned] },
      `PATCH /routines/${R}/exercises/${WE}`,
      { sets: [planned] },
    ],
    [
      { type: 'removeRoutineExercise', routineId: R, routineExerciseId: WE },
      `DELETE /routines/${R}/exercises/${WE}`,
      undefined,
    ],
    [
      { type: 'orderRoutineExercises', routineId: R, routineExerciseIds: [WE] },
      `PUT /routines/${R}/exercise-order`,
      { ids: [WE] },
    ],
    [
      { type: 'orderExercises', workoutId: W, workoutExerciseIds: [WE] },
      `PUT /workouts/${W}/exercise-order`,
      { ids: [WE] },
    ],
    [addSet(S1), `POST /workout-exercises/${WE}/sets`, { id: S1, weightKg: 80, reps: 8, rir: 2 }],
    [
      { type: 'updateSet', workoutId: W, setId: S1, patch: { reps: 10 } },
      `PATCH /sets/${S1}`,
      { reps: 10 },
    ],
    [{ type: 'deleteSet', workoutId: W, setId: S1 }, `DELETE /sets/${S1}`, undefined],
    [{ type: 'updateSettings', patch: { theme: 'light' } }, 'PATCH /settings', { theme: 'light' }],
    [
      { type: 'setTimezone', timezone: 'Asia/Tokyo' },
      'PATCH /settings',
      { timezone: 'Asia/Tokyo' },
    ],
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
