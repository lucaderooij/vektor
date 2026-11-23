import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../shared/exercises.ts';
import type { WorkoutDetail, WorkoutHistoryPage } from '../../shared/workouts.ts';
import { newOp, type Op, type OpBody } from './ops.ts';
import {
  overlayActive,
  overlayExercises,
  overlayHistory,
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

const start: OpBody = {
  type: 'startWorkout',
  workoutId: W,
  startedAt: '2026-11-22T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
};
const addBench: OpBody = {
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

describe('overlayHistory', () => {
  const summary = (id: string, startedAt: string) => ({
    id,
    startedAt,
    endedAt: startedAt,
    timezone: 'Europe/Amsterdam',
    exerciseCount: 1,
    setCount: 1,
  });
  const pages = (): WorkoutHistoryPage[] => [
    {
      workouts: [summary(W2, '2026-11-21T08:00:00.000Z')],
      nextCursor: null,
    },
  ];

  it('inserts a workout finished offline in startedAt order with its counts', () => {
    const finished = base({
      endedAt: '2026-11-22T09:00:00.000Z',
      exercises: [
        ...base().exercises,
        {
          id: WE2,
          exerciseId: EX2,
          name: 'Row',
          position: 1,
          sets: [
            { id: S2, position: 0, weightKg: 60, reps: 10, rir: null },
            { id: S3, position: 1, weightKg: 60, reps: 10, rir: null },
          ],
        },
      ],
    });
    const result = overlayHistory(
      pages(),
      ops({ type: 'finishWorkout', workoutId: W, endedAt: '2026-11-22T09:00:00.000Z' }),
      (id) => (id === W ? finished : undefined),
    );
    expect(result[0]?.workouts.map((w) => w.id)).toEqual([W, W2]);
    expect(result[0]?.workouts[0]).toMatchObject({ exerciseCount: 2, setCount: 3 });
  });

  it('removes a deleted workout', () => {
    const result = overlayHistory(
      pages(),
      ops({ type: 'deleteWorkout', workoutId: W2 }),
      () => null,
    );
    expect(result[0]?.workouts).toEqual([]);
  });

  it('recomputes counts for an edited history workout', () => {
    const edited = base({ id: W2, endedAt: '2026-11-21T09:00:00.000Z' });
    edited.startedAt = '2026-11-21T08:00:00.000Z';
    edited.exercises[0]?.sets.push({ id: S2, position: 1, weightKg: 80, reps: 8, rir: 2 });
    const result = overlayHistory(pages(), ops(addSet(S2, W2)), () => edited);
    expect(result[0]?.workouts).toHaveLength(1);
    expect(result[0]?.workouts[0]).toMatchObject({ id: W2, setCount: 2 });
  });

  it('leaves a workout alone when workoutFor returns undefined', () => {
    const p = pages();
    expect(overlayHistory(p, ops(addSet(S2, W2)), () => undefined)).toEqual(p);
  });

  it('summarize counts exercises and sets', () => {
    expect(summarize(base({ endedAt: '2026-11-22T09:00:00.000Z' }))).toMatchObject({
      id: W,
      exerciseCount: 1,
      setCount: 1,
      endedAt: '2026-11-22T09:00:00.000Z',
    });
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
    const { timezone: _, ...old } = DEFAULT_SETTINGS;
    expect(overlaySettings(old as typeof DEFAULT_SETTINGS, []).timezone).toBeNull();
    expect(
      overlaySettings(old as typeof DEFAULT_SETTINGS, ops({ type: 'updateSettings', patch: { theme: 'light' } }))
        .timezone,
    ).toBeNull();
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
