import { describe, expect, it } from 'vitest';
import { workoutDate, workoutTime } from './format.ts';

const now = new Date('2026-11-22T12:00:00Z');

describe('workout dates', () => {
  it('shows this year without the year, in British order', () => {
    expect(workoutDate('2026-11-22T08:00:00Z', 'Europe/Amsterdam', 'en', now)).toBe('Sun 22 Nov');
  });

  it('adds the year for other years', () => {
    expect(workoutDate('2025-11-22T08:00:00Z', 'Europe/Amsterdam', 'en', now)).toBe(
      'Sat, 22 Nov 2025',
    );
  });

  it("uses the workout's own timezone near midnight UTC", () => {
    expect(workoutDate('2026-11-21T23:30:00Z', 'Europe/Amsterdam', 'en', now)).toBe('Sun 22 Nov');
    expect(workoutTime('2026-11-21T23:30:00Z', 'Europe/Amsterdam', 'en')).toBe('00:30');
  });
});
