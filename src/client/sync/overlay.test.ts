import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../shared/exercises.ts';
import type { LastTime, WorkoutDetail } from '../../shared/workouts.ts';
import { newOp, opSchema, type Op, type OpBody } from './ops.ts';
import {
  lastTimeFor,
  overlayActive,
  overlayExercises,
  overlayLastTimes,
  overlayRecent,
  overlaySettings,
  overlayWorkout,
  summarize,
} from './overlay.ts';
import { DEFAULT_SETTINGS } from '../../shared/settings.ts';

const W = '00000000-0000-4000-8000-000000000001';
const W2 = '00000000-0000-4000-8000-000000000002';
const WE1 = '00000000-0000-4000-8000-0000000000a1';
const WE2 = '00000000-0000-4000-8000-0000000000a2';
const EX1 = '00000000-0000-4000-8000-0000000000e1';
const EX2 = '00000000-0000-4000-8000-0000000000e2';
const S1 = '00000000-0000-4000-8000-0000000000b1';
const S2 = '00000000-0000-4000-8000-0000000000b2';
const S3 = '00000000-0000-4000-8000-0000000000b3';

const ops = (...bodies: OpBody[]): Op[] => bodies.map((b, i) => newOp(b, 1_000 + i));

const start: Extract<OpBody, { type: 'startWorkout' }> = {
  type: 'startWorkout',
  workoutId: W,
  startedAt: '2026-11-22T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
};
const addBench: Extract<OpBody, { type: 'addWorkoutExercise' }> = {
  type: 'addWorkoutExercise',
  workoutId: W,
  workoutExerciseId: WE1,
  exerciseId: EX1,
  name: 'Bench',
};
const addSet = (setId: string, workoutId = W): OpBody => ({
  type: 'addSet',
  workoutId,
  workoutExerciseId: WE1,
  setId,
  weightKg: 80,
  reps: 8,
  rir: 2,
});

function base(overrides: Partial<WorkoutDetail> = {}): WorkoutDetail {
  return {
    id: W,
    startedAt: '2026-11-22T08:00:00.000Z',
    endedAt: null,
    timezone: 'Europe/Amsterdam',
    exercises: [
      {
        id: WE1,
        exerciseId: EX1,
        name: 'Bench',
        position: 0,
        sets: [{ id: S1, position: 0, weightKg: 80, reps: 8, rir: 2 }],
      },
    ],
    ...overrides,
  };
}

describe('overlayWorkout', () => {
  it('builds a workout from startWorkout when the base is unknown', () => {
    const w = overlayWorkout(W, undefined, ops(start, addBench, addSet(S1), addSet(S2)));
    expect(w?.endedAt).toBeNull();
    expect(w?.exercises).toHaveLength(1);
    expect(w?.exercises[0]?.name).toBe('Bench');
    expect(w?.exercises[0]?.sets.map((s) => s.position)).toEqual([0, 1]);
  });

  it('skips creates already present in the base', () => {
    const w = overlayWorkout(W, base(), ops(start, addBench, addSet(S1)));
    expect(w?.exercises).toHaveLength(1);
    expect(w?.exercises[0]?.sets).toHaveLength(1);
  });

  it('applies updateSet as an assignment and deleteSet as a filter', () => {
    const b = base();
    const updated = overlayWorkout(
      W,
      b,
      ops({ type: 'updateSet', workoutId: W, setId: S1, patch: { reps: 10, rir: null } }),
    );
    expect(updated?.exercises[0]?.sets[0]).toMatchObject({ weightKg: 80, reps: 10, rir: null });
    const deleted = overlayWorkout(W, b, ops({ type: 'deleteSet', workoutId: W, setId: S1 }));
    expect(deleted?.exercises[0]?.sets).toEqual([]);
    // The cached base is shared with TanStack Query: it must never be changed.
    expect(b.exercises[0]?.sets[0]?.reps).toBe(8);
  });

  it('finishWorkout sets endedAt', () => {
    const w = overlayWorkout(
      W,
      base(),
      ops({ type: 'finishWorkout', workoutId: W, endedAt: '2026-11-22T09:00:00.000Z' }),
    );
    expect(w?.endedAt).toBe('2026-11-22T09:00:00.000Z');
  });

  it('deleteWorkout returns null', () => {
    expect(overlayWorkout(W, base(), ops({ type: 'deleteWorkout', workoutId: W }))).toBeNull();
  });

  it('removeWorkoutExercise drops the exercise and its sets', () => {
    const w = overlayWorkout(
      W,
      base(),
      ops({ type: 'removeWorkoutExercise', workoutId: W, workoutExerciseId: WE1 }),
    );
    expect(w?.exercises).toEqual([]);
  });

  it('orderExercises takes the new order, numbered from 0, and can be repeated', () => {
    const two = base({
      exercises: [
        ...base().exercises,
        { id: WE2, exerciseId: EX2, name: 'Row', position: 4, sets: [] },
      ],
    });
    const order: OpBody = {
      type: 'orderExercises',
      workoutId: W,
      workoutExerciseIds: [WE2, WE1],
    };
    const shown = (w: WorkoutDetail | null | undefined) =>
      w?.exercises.map((e) => [e.name, e.position]);

    expect(shown(overlayWorkout(W, two, ops(order)))).toEqual([
      ['Row', 0],
      ['Bench', 1],
    ]);
    expect(shown(overlayWorkout(W, two, ops(order, order)))).toEqual([
      ['Row', 0],
      ['Bench', 1],
    ]);
    // The cached base is shared with TanStack Query: it must never be changed.
    expect(two.exercises.map((e) => e.position)).toEqual([0, 4]);
  });

  it('an exercise added after a reorder comes last', () => {
    const w = overlayWorkout(
      W,
      base(),
      ops(
        { type: 'orderExercises', workoutId: W, workoutExerciseIds: [WE1] },
        {
          type: 'addWorkoutExercise',
          workoutId: W,
          workoutExerciseId: WE2,
          exerciseId: EX2,
          name: 'Row',
        },
      ),
    );
    expect(w?.exercises.map((e) => [e.name, e.position])).toEqual([
      ['Bench', 0],
      ['Row', 1],
    ]);
  });

  it('ignores ops for other workouts and rejected ops', () => {
    const rejected = ops(addSet(S2)).map((op): Op => ({ ...op, status: 'rejected' }));
    const other = ops(addSet(S3, W2));
    const w = overlayWorkout(W, base(), [...rejected, ...other]);
    expect(w?.exercises[0]?.sets.map((s) => s.id)).toEqual([S1]);
  });

  it("positions continue after the base's highest position", () => {
    const b = base();
    b.exercises[0]?.sets.push({ id: S2, position: 3, weightKg: 80, reps: 8, rir: 2 });
    const w = overlayWorkout(W, b, ops(addSet(S3)));
    expect(w?.exercises[0]?.sets.at(-1)).toMatchObject({ id: S3, position: 4 });
  });

  it('leaves an unknown workout unknown when no op starts it', () => {
    expect(overlayWorkout(W, undefined, ops(addSet(S1)))).toBeUndefined();
  });
});

describe('overlayActive', () => {
  it('shows a workout started offline when the server says none', () => {
    expect(overlayActive(null, ops(start, addBench))?.id).toBe(W);
  });

  it('returns null after an offline finish or discard', () => {
    const finish: OpBody = { type: 'finishWorkout', workoutId: W, endedAt: '2026-11-22T09:00:00Z' };
    expect(overlayActive(base(), ops(finish))).toBeNull();
    expect(overlayActive(null, ops(start, { type: 'deleteWorkout', workoutId: W }))).toBeNull();
  });

  it('keeps an undefined base undefined when there are no start ops', () => {
    expect(overlayActive(undefined, ops(addSet(S2)))).toBeUndefined();
  });

  it('applies pending changes to the server active workout', () => {
    expect(overlayActive(base(), ops(addSet(S2)))?.exercises[0]?.sets).toHaveLength(2);
  });
});

describe('summarize', () => {
  it('counts only the exercises that have sets, and names the routine', () => {
    const planned = base({
      routine: { id: null, name: 'Push day' },
      exercises: [
        ...base().exercises,
        { id: WE2, exerciseId: EX2, name: 'Row', position: 1, sets: [] },
      ],
    });
    expect(summarize(planned)).toMatchObject({
      exerciseCount: 1,
      setCount: 1,
      routineName: 'Push day',
    });
    expect(summarize(base()).routineName).toBeNull();
  });

  it('counts exercises and sets', () => {
    expect(summarize(base({ endedAt: '2026-11-22T09:00:00.000Z' }))).toMatchObject({
      id: W,
      exerciseCount: 1,
      setCount: 1,
      endedAt: '2026-11-22T09:00:00.000Z',
    });
  });
});

describe('overlayLastTimes', () => {
  const entry = (overrides: Partial<LastTime> = {}): LastTime => ({
    exerciseId: EX1,
    workoutId: W2,
    startedAt: '2026-11-21T08:00:00.000Z',
    timezone: 'Europe/Amsterdam',
    sets: [{ weightKg: 75, reps: 8, rir: 3 }],
    ...overrides,
  });
  const finishedW = base({ endedAt: '2026-11-22T09:00:00.000Z' });
  const fromW: LastTime = {
    exerciseId: EX1,
    workoutId: W,
    startedAt: '2026-11-22T08:00:00.000Z',
    timezone: 'Europe/Amsterdam',
    sets: [{ weightKg: 80, reps: 8, rir: 2 }],
  };
  const finish: OpBody = {
    type: 'finishWorkout',
    workoutId: W,
    endedAt: '2026-11-22T09:00:00.000Z',
  };
  const only = (id: string, w: WorkoutDetail | null) => (wanted: string) =>
    wanted === id ? w : undefined;

  it("is the server's answer when this device changed nothing", () => {
    const server = [entry()];
    expect(overlayLastTimes(server, [], () => undefined)).toBe(server);
    expect(overlayLastTimes(undefined, [], () => undefined)).toBeUndefined();
  });

  it('includes a workout finished on this device, also when nothing is cached', () => {
    expect(overlayLastTimes(undefined, ops(finish), only(W, finishedW))).toEqual([fromW]);
  });

  it('a workout finished here replaces an older one', () => {
    expect(overlayLastTimes([entry()], ops(finish), only(W, finishedW))).toEqual([fromW]);
  });

  it('a workout finished here does not replace a newer one', () => {
    const newer = entry({ startedAt: '2026-11-23T08:00:00.000Z' });
    expect(overlayLastTimes([newer], ops(finish), only(W, finishedW))).toEqual([newer]);
  });

  it('leaves other exercises as they were', () => {
    const other = entry({ exerciseId: EX2 });
    const result = overlayLastTimes([other], ops(finish), only(W, finishedW));
    expect(result).toHaveLength(2);
    expect(result).toContainEqual(other);
  });

  it('drops a workout deleted here', () => {
    const deleted = ops({ type: 'deleteWorkout', workoutId: W2 });
    expect(overlayLastTimes([entry()], deleted, only(W2, null))).toEqual([]);
  });

  it('shows a set edited here in the last workout', () => {
    const edited = base({
      id: W2,
      startedAt: '2026-11-21T08:00:00.000Z',
      endedAt: '2026-11-21T09:00:00.000Z',
    });
    const result = overlayLastTimes(
      [entry()],
      ops({ type: 'updateSet', workoutId: W2, setId: S1, patch: { weightKg: 80 } }),
      only(W2, edited),
    );
    expect(result).toEqual([entry({ sets: [{ weightKg: 80, reps: 8, rir: 2 }] })]);
  });

  it("keeps the server's answer for a workout this device doesn't know", () => {
    const changed = ops({ type: 'deleteSet', workoutId: W2, setId: S1 });
    expect(overlayLastTimes([entry()], changed, () => undefined)).toEqual([entry()]);
  });

  it('ignores the workout in progress and exercises without sets', () => {
    expect(overlayLastTimes([entry()], ops(addSet(S1)), only(W, base()))).toEqual([entry()]);
    const noSets = base({
      endedAt: '2026-11-22T09:00:00.000Z',
      exercises: base().exercises.map((e) => ({ ...e, sets: [] })),
    });
    expect(overlayLastTimes([entry()], ops(finish), only(W, noSets))).toEqual([entry()]);
  });

  it('joins the sets when the exercise appears twice', () => {
    const twice = base({
      endedAt: '2026-11-22T09:00:00.000Z',
      exercises: [
        ...base().exercises,
        {
          id: WE2,
          exerciseId: EX1,
          name: 'Bench',
          position: 1,
          sets: [{ id: S2, position: 0, weightKg: 60, reps: 12, rir: null }],
        },
      ],
    });
    const [result] = overlayLastTimes(undefined, ops(finish), only(W, twice)) ?? [];
    expect(result?.sets).toEqual([
      { weightKg: 80, reps: 8, rir: 2 },
      { weightKg: 60, reps: 12, rir: null },
    ]);
  });
});

describe('lastTimeFor', () => {
  const entry: LastTime = {
    exerciseId: EX1,
    workoutId: W2,
    startedAt: '2026-11-21T08:00:00.000Z',
    timezone: 'Europe/Amsterdam',
    sets: [{ weightKg: 75, reps: 8, rir: 3 }],
  };
  const now = { id: W, startedAt: '2026-11-22T08:00:00.000Z' };

  it('finds the entry of an exercise', () => {
    expect(lastTimeFor([entry], EX1, now)).toBe(entry);
    expect(lastTimeFor([entry], EX2, now)).toBeNull();
    expect(lastTimeFor(undefined, EX1, now)).toBeNull();
  });

  it('is never the workout itself or a later one', () => {
    expect(lastTimeFor([entry], EX1, { ...now, id: W2 })).toBeNull();
    expect(lastTimeFor([entry], EX1, { id: W, startedAt: '2026-11-20T08:00:00.000Z' })).toBeNull();
  });

  it('compares moments, not their spelling', () => {
    const offset = { ...entry, startedAt: '2026-11-22T09:30:00.000+02:00' };
    expect(lastTimeFor([offset], EX1, now)).toBe(offset);
  });
});

describe('overlayExercises', () => {
  const exercise = (id: string, name: string): Exercise => ({
    id,
    name,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  });

  it("adds an exercise created offline in the server's order (lower(name), then name)", () => {
    const list = [exercise(EX1, 'bench'), exercise(EX2, 'Squat')];
    const result = overlayExercises(
      list,
      ops({
        type: 'createExercise',
        exerciseId: '00000000-0000-4000-8000-0000000000e3',
        name: 'Row',
      }),
    );
    expect(result?.map((e) => e.name)).toEqual(['bench', 'Row', 'Squat']);
  });

  it('skips one already present by id', () => {
    const list = [exercise(EX1, 'Bench')];
    expect(
      overlayExercises(list, ops({ type: 'createExercise', exerciseId: EX1, name: 'Bench' })),
    ).toHaveLength(1);
  });

  it('makes exercises favourites, also one created here, and not any more', () => {
    const list = [
      { ...exercise(EX1, 'Bench'), favourite: true },
      { ...exercise(EX2, 'Squat'), favourite: false },
    ];
    const EX3 = '00000000-0000-4000-8000-0000000000e3';
    const changes = ops(
      { type: 'createExercise', exerciseId: EX3, name: 'Row' },
      { type: 'setFavourite', exerciseId: EX3, favourite: true },
      { type: 'setFavourite', exerciseId: EX2, favourite: true },
      { type: 'setFavourite', exerciseId: EX1, favourite: false },
      { type: 'setFavourite', exerciseId: EX2, favourite: false },
      { type: 'setFavourite', exerciseId: EX2, favourite: true },
    );

    expect(overlayExercises(list, changes)?.map((e) => [e.name, e.favourite])).toEqual([
      ['Bench', false],
      ['Row', true],
      ['Squat', true],
    ]);
    // Shared cached objects are never changed.
    expect(list[0]?.favourite).toBe(true);
  });

  it('sets the load changed here, the last one per exercise, over the server list', () => {
    const pushUp = {
      kind: 'bodyweight',
      sharePct: 64,
      origin: 'study',
      studyRow: 'pushUp',
    } as const;
    const measured = { ...pushUp, sharePct: 61, origin: 'measured' } as const;
    const list = [{ ...exercise(EX1, 'Bench'), load: pushUp }, exercise(EX2, 'Push-up')];
    const changes = ops(
      { type: 'setLoad', exerciseId: EX2, load: pushUp },
      { type: 'setLoad', exerciseId: EX2, load: measured },
      { type: 'setLoad', exerciseId: EX1, load: { kind: 'weights' } },
    );

    expect(overlayExercises(list, changes)?.map((e) => [e.name, e.load])).toEqual([
      ['Bench', { kind: 'weights' }],
      ['Push-up', measured],
    ]);
    expect(list[0]?.load).toBe(pushUp);
  });

  it('leaves a favourite as the server has it when the change was refused', () => {
    const list = [{ ...exercise(EX1, 'Bench'), favourite: false }];
    const refused = ops({ type: 'setFavourite', exerciseId: EX1, favourite: true }).map(
      (op): Op => ({ ...op, status: 'rejected' }),
    );

    expect(overlayExercises(list, refused)).toBe(list);
  });

  it('is the list itself when a change is of an exercise it has not got', () => {
    const list = [exercise(EX1, 'Bench')];

    expect(
      overlayExercises(list, ops({ type: 'setFavourite', exerciseId: EX2, favourite: true })),
    ).toEqual(list);
  });

  it('stays unknown when nothing is cached', () => {
    expect(
      overlayExercises(undefined, ops({ type: 'createExercise', exerciseId: EX1, name: 'Bench' })),
    ).toBeUndefined();
  });
});

describe('overlaySettings', () => {
  it('applies setting changes in the order they were made', () => {
    const changes = ops(
      { type: 'updateSettings', patch: { weightUnit: 'lb', theme: 'light' } },
      { type: 'updateSettings', patch: { theme: 'dark' } },
    );
    expect(overlaySettings(DEFAULT_SETTINGS, changes)).toEqual({
      ...DEFAULT_SETTINGS,
      weightUnit: 'lb',
      theme: 'dark',
    });
  });

  it('applies the automatic timezone in order with other changes', () => {
    const changes = ops(
      { type: 'setTimezone', timezone: 'Asia/Tokyo' },
      { type: 'updateSettings', patch: { theme: 'light' } },
      { type: 'setTimezone', timezone: 'America/New_York' },
    );
    expect(overlaySettings(DEFAULT_SETTINGS, changes)).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      timezone: 'America/New_York',
    });
  });

  it('reads settings cached before the timezone existed as having none', () => {
    const old = { weightUnit: 'kg', effortUnit: 'rir', theme: 'dark', language: 'en' } as const;
    expect(overlaySettings(old, []).timezone).toBeNull();
    expect(
      overlaySettings(old, ops({ type: 'updateSettings', patch: { theme: 'light' } })).timezone,
    ).toBeNull();
  });

  it('reads settings cached before the period of the totals existed as all time', () => {
    const { totalsPeriod, ...old } = { ...DEFAULT_SETTINGS, timezone: 'Asia/Tokyo' };
    const changes = ops({ type: 'updateSettings', patch: { theme: 'light' } });

    expect(overlaySettings(old, [])).toEqual({ ...old, totalsPeriod });
    expect(overlaySettings(old, changes).totalsPeriod).toBe('all');
  });

  it('applies a change of the period of the totals', () => {
    const changes = ops(
      { type: 'updateSettings', patch: { totalsPeriod: 'month' } },
      { type: 'setTimezone', timezone: 'Asia/Tokyo' },
    );

    expect(overlaySettings(DEFAULT_SETTINGS, changes).totalsPeriod).toBe('month');
  });

  it('ignores refused changes and other ops', () => {
    const [refused] = ops({ type: 'updateSettings', patch: { language: 'nl' } });
    if (!refused) throw new Error('no op');
    expect(
      overlaySettings(DEFAULT_SETTINGS, [{ ...refused, status: 'rejected' }, ...ops(start)]),
    ).toBe(DEFAULT_SETTINGS);
  });

  it('leaves workouts alone', () => {
    const w = base();
    expect(overlayWorkout(W, w, ops({ type: 'updateSettings', patch: { theme: 'light' } }))).toBe(
      w,
    );
  });
});

describe('planned workouts', () => {
  const R = '00000000-0000-4000-8000-0000000000c1';
  const plannedSets = [
    { id: S2, weightKg: 60, reps: 12, rir: 3 },
    { id: S3, weightKg: null, reps: 8, rir: null },
  ];
  const planned: OpBody[] = [
    { ...start, routine: { id: R, name: 'Push day' } },
    { ...addBench, plannedSets },
  ];

  it('show their routine and planned sets before they reach the server', () => {
    const w = overlayActive(null, ops(...planned, addSet(S1)));
    expect(w?.routine).toEqual({ id: R, name: 'Push day' });
    expect(w?.exercises[0]).toMatchObject({ plannedSets, sets: [{ id: S1 }] });
  });

  it('take the server copy once it has them', () => {
    const server = base({ routine: { id: null, name: 'Push day' } });
    expect(overlayWorkout(W, server, ops(...planned))).toEqual(server);
  });

  it('leave a free-form workout without either', () => {
    const w = overlayWorkout(W, undefined, ops(start, addBench));
    expect(w).not.toHaveProperty('routine');
    expect(w?.exercises[0]).not.toHaveProperty('plannedSets');
  });

  it('are kept in the outbox as they are, and so are changes from before them', () => {
    for (const op of ops(...planned, start, addBench)) {
      expect(opSchema.parse(JSON.parse(JSON.stringify(op)))).toEqual(op);
    }
  });
});

describe('overlayRecent', () => {
  const done = base({ endedAt: '2026-11-22T09:00:00.000Z' });
  const earlier = base({
    id: W2,
    startedAt: '2026-11-21T08:00:00.000Z',
    endedAt: '2026-11-21T09:00:00.000Z',
    exercises: [],
  });
  const finish: OpBody = {
    type: 'finishWorkout',
    workoutId: W,
    endedAt: '2026-11-22T09:00:00.000Z',
  };
  /** As the app calls it: changed workouts are the known copy with the changes over it. */
  const recent = (list: WorkoutDetail[] | undefined, changes: Op[], known: WorkoutDetail[] = []) =>
    overlayRecent(list, changes, (id) =>
      overlayWorkout(
        id,
        [...(list ?? []), ...known].find((w) => w.id === id),
        changes,
      ),
    );
  const weights = (list: WorkoutDetail[] | undefined) =>
    list?.map((w) => w.exercises.flatMap((e) => e.sets.map((s) => s.weightKg)));

  it("is the server's answer when this device changed nothing", () => {
    const server = [done];
    expect(recent(server, [])).toBe(server);
    expect(recent(undefined, [])).toBeUndefined();
  });

  it('adds a workout finished here, oldest first', () => {
    const later = { ...earlier, startedAt: '2026-11-23T08:00:00.000Z' };
    const list = recent([earlier, { ...later, id: S3 }], ops(start, addBench, addSet(S1), finish));

    expect(list?.map((w) => w.id)).toEqual([W2, W, S3]);
    expect(weights(list)).toEqual([[], [80], []]);
  });

  it('leaves out a workout in progress, known or started here', () => {
    expect(recent([earlier], ops(start, addBench, addSet(S1)))).toEqual([earlier]);
    expect(recent([earlier], ops(addSet(S2)), [base()])).toEqual([earlier]);
  });

  it('counts a workout changed here once, as it is here', () => {
    const changes = ops(
      { type: 'updateSet', workoutId: W, setId: S1, patch: { weightKg: 85 } },
      addSet(S2),
    );

    expect(weights(recent([earlier, done], changes))).toEqual([[], [85, 80]]);
  });

  it('leaves out a workout deleted here', () => {
    expect(recent([earlier, done], ops({ type: 'deleteWorkout', workoutId: W }))).toEqual([
      earlier,
    ]);
  });

  it('does not double a synced change the server data already has', () => {
    const changes = ops(start, addBench, addSet(S1), finish).map((op): Op => ({
      ...op,
      status: 'synced',
      syncedAt: 2,
    }));

    expect(weights(recent([done], changes))).toEqual([[80]]);
  });

  it('keeps what it has of a workout this device does not know', () => {
    const changes = ops(addSet(S2, S3));
    expect(recent([earlier], changes)).toEqual([earlier]);
  });

  it('ignores refused changes', () => {
    const refused = ops({ type: 'deleteWorkout', workoutId: W }).map((op): Op => ({
      ...op,
      status: 'rejected',
    }));
    expect(recent([done], refused)).toEqual([done]);
  });

  it("without the server's answer, knows only what was finished here", () => {
    expect(recent(undefined, ops(start, addBench, addSet(S1), finish))?.map((w) => w.id)).toEqual([
      W,
    ]);
    // Nothing finished here says nothing about the week.
    expect(recent(undefined, ops(start))).toBeUndefined();
  });
});
