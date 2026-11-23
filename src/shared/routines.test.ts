import { describe, expect, it } from 'vitest';
import { createRoutineSchema, plannedSetsSchema, updateRoutineSchema } from './routines.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const set = (n: number, overrides: Record<string, unknown> = {}) => ({
  id: id(n),
  weightKg: 80,
  reps: 8,
  rir: 2,
  ...overrides,
});
const accepts = (sets: unknown) => plannedSetsSchema.safeParse(sets).success;

describe('planned sets', () => {
  it('take a weight, reps and effort; weight and effort may be open', () => {
    expect(accepts([set(1)])).toBe(true);
    expect(accepts([set(1, { weightKg: null, rir: null })])).toBe(true);
    expect(accepts([set(1, { weightKg: 0, rir: 0 })])).toBe(true);
  });

  it('are 1 to 30, each with its own id', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => set(i));
    expect(accepts([])).toBe(false);
    expect(accepts(many(30))).toBe(true);
    expect(accepts(many(31))).toBe(false);
    expect(accepts([set(1), set(1)])).toBe(false);
  });

  it.each([{ reps: 0 }, { reps: null }, { reps: 1000 }, { rir: 0.25 }, { weightKg: -1 }])(
    'refuse %j',
    (overrides) => {
      expect(accepts([set(1, overrides)])).toBe(false);
    },
  );
});

describe('a routine', () => {
  it('has a trimmed name of 1 to 80 characters', () => {
    const name = (value: string) => createRoutineSchema.safeParse({ id: id(1), name: value });
    expect(name('  Push day ').data?.name).toBe('Push day');
    expect(name('   ').success).toBe(false);
    expect(name('x'.repeat(81)).success).toBe(false);
  });

  it('is changed by name, schedule or both, and nothing else', () => {
    const accepted = (value: unknown) => updateRoutineSchema.safeParse(value).success;
    expect(accepted({ name: 'Pull' })).toBe(true);
    expect(accepted({ schedule: { kind: 'weekdays', days: [1] } })).toBe(true);
    expect(accepted({ name: 'Pull', schedule: { kind: 'none' } })).toBe(true);
    expect(accepted({})).toBe(false);
    expect(accepted({ name: 'Pull', color: 'red' })).toBe(false);
  });
});
