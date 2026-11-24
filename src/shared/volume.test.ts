import { describe, expect, it } from 'vitest';
import { volumeLoad } from './volume.ts';

describe('volumeLoad', () => {
  it.each([
    ['no sets', [], 0],
    [
      'two equal sets',
      [
        [80, 8],
        [80, 8],
      ],
      1280,
    ],
    ['bodyweight only', [[0, 10]], 0],
    ['a fraction of a kilo', [[82.5, 5]], 412.5],
  ])('adds up weight × reps: %s', (_, sets, volume) => {
    expect(volumeLoad(sets.map(([weightKg = 0, reps = 0]) => ({ weightKg, reps })))).toBe(volume);
  });
});
