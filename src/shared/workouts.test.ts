import { describe, expect, it } from 'vitest';
import {
  addWorkoutExerciseSchema,
  startWorkoutSchema,
  workoutDetailSchema,
  workoutSummarySchema,
} from './workouts.ts';

const id = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
const start = { id: id(1), startedAt: '2026-11-24T08:00:00.000Z', timezone: 'Europe/Amsterdam' };
const planned = (n: number) => ({ id: id(n), weightKg: null, reps: 8, rir: null });

describe('starting a workout', () => {
  it('needs no routine', () => {
    expect(startWorkoutSchema.parse(start)).toEqual(start);
  });

  it("takes a routine's id and trimmed name", () => {
    const parsed = startWorkoutSchema.parse({ ...start, routine: { id: id(2), name: ' Push ' } });
    expect(parsed.routine).toEqual({ id: id(2), name: 'Push' });
  });

  it.each([{ id: id(2), name: ' ' }, { id: 'x', name: 'Push' }, { name: 'Push' }])(
    'refuses the routine %o',
    (routine) => {
      expect(startWorkoutSchema.safeParse({ ...start, routine }).success).toBe(false);
    },
  );
});

describe('adding an exercise', () => {
  const add = { id: id(3), exerciseId: id(4) };
  const accepts = (plannedSets: unknown) =>
    addWorkoutExerciseSchema.safeParse({ ...add, plannedSets }).success;

  it('needs no planned sets', () => {
    expect(addWorkoutExerciseSchema.parse(add)).toEqual(add);
  });

  it('takes 1 to 30 planned sets with their own ids', () => {
    const many = Array.from({ length: 31 }, (_, n) => planned(n + 1));
    expect(accepts([planned(1)])).toBe(true);
    expect(accepts(many.slice(0, 30))).toBe(true);
    expect(accepts(many)).toBe(false);
    expect(accepts([])).toBe(false);
    expect(accepts([planned(1), planned(1)])).toBe(false);
  });
});

describe('answers', () => {
  const exercise = { id: id(5), exerciseId: id(4), name: 'Bench', position: 0, sets: [] };
  const detail = { ...start, endedAt: null, exercises: [exercise] };

  it('read as free-form without the planned fields (an earlier version)', () => {
    expect(workoutDetailSchema.parse(detail)).toEqual(detail);
    const summary = { ...start, endedAt: start.startedAt, exerciseCount: 1, setCount: 2 };
    expect(workoutSummarySchema.parse(summary)).toEqual(summary);
  });

  it("carry the routine, also one that is gone, and the exercises' planned sets", () => {
    const full = {
      ...detail,
      routine: { id: null, name: 'Push' },
      exercises: [{ ...exercise, plannedSets: [planned(1)] }],
    };
    expect(workoutDetailSchema.parse(full)).toEqual(full);
  });
});
