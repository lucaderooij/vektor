import { describe, expect, it } from 'vitest';
import { rirToRpe, rpeToRir } from './effort.ts';
import { setInputSchema } from './workouts.ts';

describe('RIR and RPE (RIR = 10 − RPE, Zourdos et al. 2016)', () => {
  it.each([
    [0, 10],
    [1, 9],
    [1.5, 8.5],
    [3, 7],
    [9, 1],
  ])('RIR %d is RPE %d', (rir, rpe) => {
    expect(rirToRpe(rir)).toBe(rpe);
    expect(rpeToRir(rpe)).toBe(rir);
  });

  it('keeps "no effort recorded" as null both ways', () => {
    expect(rirToRpe(null)).toBeNull();
    expect(rpeToRir(null)).toBeNull();
  });
});

describe('setInputSchema', () => {
  const valid = { weightKg: 82.5, reps: 6, rir: 1.5 };

  it('accepts a set with and without RIR, and RIR 0', () => {
    expect(setInputSchema.parse(valid)).toEqual(valid);
    expect(setInputSchema.parse({ ...valid, rir: null }).rir).toBeNull();
    expect(setInputSchema.parse({ ...valid, rir: 0 }).rir).toBe(0);
  });

  it('accepts bodyweight (0 kg), 1.25 kg plates and pounds kept to 4 decimals', () => {
    expect(setInputSchema.parse({ ...valid, weightKg: 0 }).weightKg).toBe(0);
    expect(setInputSchema.parse({ ...valid, weightKg: 61.25 }).weightKg).toBe(61.25);
    expect(setInputSchema.parse({ ...valid, weightKg: 20.4117 }).weightKg).toBe(20.4117);
  });

  it.each([
    ['negative weight', { weightKg: -2.5 }],
    ['weight over 999.75', { weightKg: 1000 }],
    ['more than 4 decimals', { weightKg: 20.41166 }],
    ['negative reps', { reps: -1 }],
    ['fractional reps', { reps: 6.5 }],
    ['RIR above 9', { rir: 9.5 }],
    ['RIR below 0', { rir: -0.5 }],
    ['RIR not in half steps', { rir: 1.25 }],
  ])('rejects %s', (_label, change) => {
    expect(setInputSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});
