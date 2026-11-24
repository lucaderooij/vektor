import { describe, expect, it } from 'vitest';
import type { WorkoutDetail, WorkoutTotals } from '../../shared/workouts.ts';
import { newOp, type Op, type OpBody } from './ops.ts';
import { overlayTotals, overlayWorkout, totalsOf } from './overlay.ts';

const W = '00000000-0000-4000-8000-000000000001';
const EARLIER = '00000000-0000-4000-8000-000000000002';
const LATER = '00000000-0000-4000-8000-000000000003';
const BENCH = '00000000-0000-4000-8000-0000000000a1';
const SQUAT = '00000000-0000-4000-8000-0000000000a2';
const EXERCISE = '00000000-0000-4000-8000-0000000000e1';
const [S1, S2, S3] = [
  '00000000-0000-4000-8000-0000000000b1',
  '00000000-0000-4000-8000-0000000000b2',
  '00000000-0000-4000-8000-0000000000b3',
] as const;

const ops = (...bodies: OpBody[]): Op[] => bodies.map((b, i) => newOp(b, 1_000 + i));
const withStatus = (changes: Op[], status: Op['status']): Op[] =>
  changes.map((op) => ({ ...op, status }));

/** 80 × 8 and 100 × 5: a volume of 1140. */
const done: WorkoutDetail = {
  id: W,
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  timezone: 'Europe/Amsterdam',
  exercises: [
    {
      id: BENCH,
      exerciseId: EXERCISE,
      name: 'Bench press',
      position: 0,
      sets: [{ id: S1, position: 0, weightKg: 80, reps: 8, rir: null }],
    },
    {
      id: SQUAT,
      exerciseId: EXERCISE,
      name: 'Squat',
      position: 1,
      sets: [{ id: S2, position: 0, weightKg: 100, reps: 5, rir: null }],
    },
  ],
};

const row = (id: string, startedAt: string, volumeKg: number): WorkoutTotals => ({
  id,
  startedAt,
  endedAt: startedAt,
  timezone: 'Europe/Amsterdam',
  volumeKg,
});

const earlier = row(EARLIER, '2026-11-21T08:00:00.000Z', 500);
const later = row(LATER, '2026-11-23T08:00:00.000Z', 700);
const server = [earlier, totalsOf(done), later];

const started: OpBody[] = [
  { type: 'startWorkout', workoutId: W, startedAt: done.startedAt, timezone: done.timezone },
  {
    type: 'addWorkoutExercise',
    workoutId: W,
    workoutExerciseId: BENCH,
    exerciseId: EXERCISE,
    name: 'Bench press',
  },
  addSet(S1, 80, 8),
];
const finish: OpBody = { type: 'finishWorkout', workoutId: W, endedAt: '2026-11-22T09:00:00.000Z' };
const remove: OpBody = { type: 'deleteWorkout', workoutId: W };

function addSet(setId: string, weightKg: number, reps: number): OpBody {
  return {
    type: 'addSet',
    workoutId: W,
    workoutExerciseId: BENCH,
    setId,
    weightKg,
    reps,
    rir: null,
  };
}

/** As the app calls it: a changed workout is the copy known here with the changes over it. */
const totals = (base: WorkoutTotals[] | undefined, changes: Op[], known: WorkoutDetail[] = []) =>
  overlayTotals(base, changes, (id) =>
    overlayWorkout(
      id,
      known.find((w) => w.id === id),
      changes,
    ),
  );

describe('totalsOf', () => {
  it('is what the server makes of the same workout', () => {
    expect(totalsOf(done)).toEqual({
      id: W,
      startedAt: '2026-11-22T08:00:00.000Z',
      endedAt: '2026-11-22T09:00:00.000Z',
      timezone: 'Europe/Amsterdam',
      volumeKg: 1140,
    });
  });
});

describe('overlayTotals', () => {
  it("is the server's answer when this device changed nothing", () => {
    expect(totals(server, [])).toBe(server);
  });

  it("is not known without the server's, whatever was finished here", () => {
    expect(totals(undefined, [])).toBeUndefined();
    expect(totals(undefined, ops(...started, finish))).toBeUndefined();
  });

  it('adds a workout finished here, oldest first', () => {
    expect(totals([earlier, later], ops(...started, finish))).toEqual([
      earlier,
      { ...totalsOf(done), volumeKg: 640 },
      later,
    ]);
  });

  it('leaves out a workout in progress', () => {
    expect(totals([earlier], ops(...started))).toEqual([earlier]);
    expect(totals([earlier], ops(addSet(S3, 60, 5)), [{ ...done, endedAt: null }])).toEqual([
      earlier,
    ]);
  });

  it('counts a workout changed here once, as it is here', () => {
    const changes = ops(
      { type: 'updateSet', workoutId: W, setId: S1, patch: { reps: 10 } },
      { type: 'deleteSet', workoutId: W, setId: S2 },
      addSet(S3, 50, 4),
    );

    expect(totals(server, changes, [done])?.map((w) => w.volumeKg)).toEqual([500, 1000, 700]);
  });

  it('counts a synced change once, also when the rows already have it', () => {
    const changes = withStatus(ops(...started, finish), 'synced');

    expect(totals(server, changes, [done])).toEqual(server);
  });

  it('leaves out a workout deleted here', () => {
    expect(totals(server, ops(remove), [done])).toEqual([earlier, later]);
  });

  it('leaves out a deleted one the device has no copy of any more', () => {
    expect(totals(server, withStatus(ops(remove), 'synced'))).toEqual([earlier, later]);
  });

  it('still counts one whose deletion was refused', () => {
    expect(totals(server, withStatus(ops(remove), 'rejected'), [done])).toEqual(server);
  });

  it("keeps the server's row of a changed workout that isn't known here", () => {
    expect(totals(server, ops(addSet(S3, 50, 4)))).toEqual(server);
  });
});
