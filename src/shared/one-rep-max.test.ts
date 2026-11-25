import { describe, expect, it } from 'vitest';
import { estimateOneRepMax } from './one-rep-max.ts';

describe('estimateOneRepMax', () => {
  it('is the weight itself after one rep', () => {
    for (const weight of [20, 101.25, 102.5, 142.8816, 999.75]) {
      expect(estimateOneRepMax(weight, 1)).toBe(weight);
    }
  });

  it.each([
    [100, 2, 102.859],
    [100, 5, 112.511],
    [80, 8, 99.33],
    // Brzycki's own example: 225 for 10 is about 300.
    [225, 10, 300.08],
  ])('follows Brzycki (1993): %d × %d is %d', (weight, reps, max) => {
    expect(estimateOneRepMax(weight, reps)).toBeCloseTo(max, 2);
  });

  it('has none over 10 reps, without reps, or without weight', () => {
    expect(estimateOneRepMax(60, 11)).toBeNull();
    expect(estimateOneRepMax(60, 0)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
  });
});
