import { describe, expect, it } from 'vitest';
import type { WorkoutSet } from '../../../shared/workouts.ts';
import {
  effortValue,
  formatEffort,
  formatWeight,
  topSet,
  workoutDate,
  workoutTime,
} from './format.ts';
import { effortOptions, weightOptions } from './steppers.ts';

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

  it('shows Dutch dates in Dutch', () => {
    expect(workoutDate('2026-11-22T08:00:00Z', 'Europe/Amsterdam', 'nl', now)).toBe('zo 22 nov');
  });

  it("uses the workout's own timezone near midnight UTC", () => {
    expect(workoutDate('2026-11-21T23:30:00Z', 'Europe/Amsterdam', 'en', now)).toBe('Sun 22 Nov');
    expect(workoutTime('2026-11-21T23:30:00Z', 'Europe/Amsterdam', 'en')).toBe('00:30');
  });
});

describe('steppers per unit', () => {
  it('moves kg in 2.5 kg steps and pounds in 5 lb steps', () => {
    expect(weightOptions('kg')).toEqual({ step: 2.5, min: 0, max: 999.75, decimals: 2 });
    expect(weightOptions('lb')).toEqual({ step: 5, min: 0, max: 2204, decimals: 2 });
  });

  it('runs RIR 0–9 from 2 and RPE 1–10 from 8 (the same effort), in half steps', () => {
    expect(effortOptions('rir')).toEqual({
      options: { step: 0.5, min: 0, max: 9, decimals: 1 },
      startAt: 2,
    });
    expect(effortOptions('rpe')).toEqual({
      options: { step: 0.5, min: 1, max: 10, decimals: 1 },
      startAt: 8,
    });
  });
});

describe('weights and effort as shown', () => {
  const set = (weightKg: number, reps: number): WorkoutSet => ({
    id: '00000000-0000-4000-8000-000000000001',
    position: 0,
    weightKg,
    reps,
    rir: null,
  });

  it('shows kg as stored, to 2 decimals', () => {
    expect(formatWeight(82.5, 'kg')).toBe('82.5');
    expect(formatWeight(20.4117, 'kg')).toBe('20.41');
  });

  it('shows a weight entered as 45 lb as 45 again', () => {
    expect(formatWeight(20.4117, 'lb')).toBe('45');
    expect(formatWeight(20, 'lb')).toBe('44.09');
  });

  it('shows the top set in the chosen unit', () => {
    expect(topSet([set(20.4117, 10), set(22.6796, 6)], 'lb')).toBe('50 × 6');
    expect(topSet([], 'kg')).toBeNull();
  });

  it('shows effort as RIR or as RPE = 10 − RIR', () => {
    expect(effortValue(2, 'rir')).toBe(2);
    expect(effortValue(2, 'rpe')).toBe(8);
    expect(formatEffort(1.5, 'rpe')).toBe('8.5');
    expect(formatEffort(0, 'rir')).toBe('0');
  });
});
