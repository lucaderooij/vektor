import { describe, expect, it } from 'vitest';
import type { Routine } from '../../../shared/routines.ts';
import { opBodySchema } from '../../sync/ops.ts';
import { startOps } from './start.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = { startedAt: '2026-11-24T08:00:00.000Z', timezone: 'Europe/Amsterdam' };

const push: Routine = {
  id: id(1),
  name: 'Push day',
  schedule: { kind: 'none' },
  exercises: [
    {
      id: id(11),
      exerciseId: id(21),
      name: 'Bench press',
      position: 0,
      sets: [
        { id: id(31), weightKg: 60, reps: 12, rir: 3 },
        { id: id(32), weightKg: null, reps: 8, rir: null },
      ],
    },
    {
      id: id(12),
      exerciseId: id(22),
      name: 'Dip',
      position: 1,
      sets: [{ id: id(33), weightKg: 0, reps: 10, rir: 1 }],
    },
  ],
};

describe('startOps', () => {
  it('starts a free-form workout', () => {
    const { ops, result } = startOps(null, at);

    expect(ops).toEqual([{ type: 'startWorkout', workoutId: result, ...at }]);
  });

  it('starts from a routine: its name, then its exercises with their planned sets, in order', () => {
    const { ops, result } = startOps(push, at);

    expect(ops).toMatchObject([
      { type: 'startWorkout', workoutId: result, ...at, routine: { id: id(1), name: 'Push day' } },
      {
        type: 'addWorkoutExercise',
        workoutId: result,
        exerciseId: id(21),
        name: 'Bench press',
        plannedSets: [
          { weightKg: 60, reps: 12, rir: 3 },
          { weightKg: null, reps: 8, rir: null },
        ],
      },
      {
        type: 'addWorkoutExercise',
        workoutId: result,
        exerciseId: id(22),
        name: 'Dip',
        plannedSets: [{ weightKg: 0, reps: 10, rir: 1 }],
      },
    ]);
    for (const op of ops) expect(opBodySchema.parse(op)).toEqual(op);
  });

  it('gives everything its own id, so the same routine can be started again', () => {
    const ids = [startOps(push, at), startOps(push, at)].flatMap(({ ops, result }) => [
      result,
      ...ops.flatMap((op) =>
        op.type === 'addWorkoutExercise'
          ? [op.workoutExerciseId, ...(op.plannedSets ?? []).map((s) => s.id)]
          : [],
      ),
    ]);

    expect(new Set(ids).size).toBe(ids.length);
    const ofTheRoutine = [id(11), id(12), id(31), id(32), id(33)];
    expect(ids.filter((one) => ofTheRoutine.includes(one))).toEqual([]);
  });
});
