import { describe, expect, it } from 'vitest';
import type { LastTime } from '../../../shared/workouts.ts';
import { startingDraft } from './draft.ts';

const lastTime: LastTime = {
  exerciseId: '00000000-0000-4000-8000-0000000000e1',
  workoutId: '00000000-0000-4000-8000-000000000001',
  startedAt: '2026-11-21T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
  sets: [
    { weightKg: 80, reps: 8, rir: 2 },
    { weightKg: 85, reps: 5, rir: 0 },
  ],
};
const logged = (weightKg: number, reps: number, rir: number | null) => ({
  id: '00000000-0000-4000-8000-0000000000b1',
  position: 0,
  weightKg,
  reps,
  rir,
});

describe('startingDraft', () => {
  it('copies the previous set of this workout, whatever happened last time', () => {
    const sets = [logged(60, 10, 3), logged(62.5, 9, null)];
    expect(startingDraft(sets, lastTime)).toEqual({ weightKg: 62.5, reps: 9, rir: null });
  });

  it("starts a first set from last time's first set", () => {
    expect(startingDraft([], lastTime)).toEqual({ weightKg: 80, reps: 8, rir: 2 });
  });

  it('starts empty-handed without a last time', () => {
    expect(startingDraft([], null)).toEqual({ weightKg: 0, reps: 8, rir: null });
  });
});
