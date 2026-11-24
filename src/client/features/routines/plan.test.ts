import { describe, expect, it } from 'vitest';
import { plannedSetsSchema, type PlannedSet } from '../../../shared/routines.ts';
import { allEqual, newPlan, withSetAdded, withSetChanged, withSetRemoved } from './plan.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const set = (n: number, overrides: Partial<PlannedSet> = {}): PlannedSet => ({
  id: id(n),
  weightKg: 80,
  reps: 8,
  rir: 2,
  ...overrides,
});

describe('newPlan', () => {
  it('is 3 sets of 8 reps with weight and effort open', () => {
    const plan = newPlan();

    expect(plan.map(({ weightKg, reps, rir }) => [weightKg, reps, rir])).toEqual([
      [null, 8, null],
      [null, 8, null],
      [null, 8, null],
    ]);
    expect(plannedSetsSchema.safeParse(plan).success).toBe(true);
  });
});

describe('withSetAdded', () => {
  it('copies the last set with its own id and keeps the others', () => {
    const sets = [set(1), set(2, { weightKg: null, reps: 5, rir: null })];

    const added = withSetAdded(sets);

    expect(added.slice(0, 2)).toEqual(sets);
    expect(added[2]).toMatchObject({ weightKg: null, reps: 5, rir: null });
    expect(new Set(added.map((s) => s.id)).size).toBe(3);
  });

  it('stops at 30', () => {
    const full = Array.from({ length: 30 }, (_, n) => set(n));
    expect(withSetAdded(full)).toEqual(full);
  });
});

describe('allEqual', () => {
  it('compares weight, reps and effort, not ids', () => {
    expect(allEqual([set(1)])).toBe(true);
    expect(allEqual([set(1), set(2)])).toBe(true);
    expect(allEqual([set(1), set(2, { weightKg: 82.5 })])).toBe(false);
    expect(allEqual([set(1), set(2, { reps: 6 })])).toBe(false);
    expect(allEqual([set(1), set(2, { rir: null })])).toBe(false);
  });
});

describe('withSetChanged', () => {
  const values = { weightKg: 60, reps: 10, rir: null };

  it('changes one set and keeps its id', () => {
    expect(withSetChanged([set(1), set(2)], id(2), values, false)).toEqual([
      set(1),
      { id: id(2), ...values },
    ]);
  });

  it('changes all sets and keeps their ids', () => {
    expect(withSetChanged([set(1), set(2)], id(2), values, true)).toEqual([
      { id: id(1), ...values },
      { id: id(2), ...values },
    ]);
  });
});

describe('withSetRemoved', () => {
  it('removes one set, but never the last', () => {
    expect(withSetRemoved([set(1), set(2)], id(1))).toEqual([set(2)]);
    expect(withSetRemoved([set(1)], id(1))).toEqual([set(1)]);
  });
});
