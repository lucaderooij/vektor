import { describe, expect, it } from 'vitest';
import { formatShortVolume, formatVolume, grouped, workoutDay, workoutMinutes } from './format.ts';

describe('grouped', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1204, '1 204'],
    [1234567, '1 234 567'],
  ])('shows %s as %s', (value, text) => {
    expect(grouped(value)).toBe(text);
  });
});

describe('formatVolume', () => {
  it.each([
    [0, 'kg', '0'],
    [999.4, 'kg', '999'],
    [999.5, 'kg', '1 000'],
    [12600, 'kg', '12 600'],
    [1234567, 'kg', '1 234 567'],
    [100, 'lb', '220'],
  ] as const)('shows %s kg in %s as %s', (kg, unit, text) => {
    expect(formatVolume(kg, unit)).toBe(text);
  });
});

describe('formatShortVolume', () => {
  it.each([
    [0, 'kg', '0'],
    [99_999, 'kg', '99 999'],
    // What shows as 100 000 is shortened too.
    [99_999.6, 'kg', '100k'],
    [100_000, 'kg', '100k'],
    [103_000, 'kg', '103k'],
    [103_499, 'kg', '103k'],
    [103_600, 'kg', '104k'],
    [999_600, 'kg', '1 000k'],
    [1_248_300, 'kg', '1 248k'],
    // By the unit shown: 99 208 and 100 089 lb.
    [45_000, 'lb', '99 208'],
    [45_400, 'lb', '100k'],
  ] as const)('shows %s kg in %s as %s', (kg, unit, text) => {
    expect(formatShortVolume(kg, unit)).toBe(text);
  });
});

describe('workoutMinutes', () => {
  it.each([
    ['2026-11-24T08:52:00Z', 52],
    ['2026-11-24T08:29:29Z', 29],
    ['2026-11-24T08:29:30Z', 30],
    ['2026-11-24T07:00:00Z', 0],
  ])('from 08:00 until %s: %s', (endedAt, minutes) => {
    expect(workoutMinutes('2026-11-24T08:00:00Z', endedAt)).toBe(minutes);
  });
});

describe('workoutDay', () => {
  it.each([
    ['Europe/Amsterdam', '2026-11-25'],
    ['America/New_York', '2026-11-24'],
    ['Mars/Olympus', '2026-11-24'],
  ])('is the date in %s', (timezone, date) => {
    expect(workoutDay({ startedAt: '2026-11-24T23:30:00Z', timezone })).toBe(date);
  });
});
