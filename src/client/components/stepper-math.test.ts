import { describe, expect, it } from 'vitest';
import { formatNumber, parseTypedNumber, stepValue, type StepOptions } from './stepper-math.ts';

// The v1 steppers (design spec, section 9).
const weight: StepOptions = { step: 2.5, min: 0, max: 999.75, decimals: 2 };
const reps: StepOptions = { step: 1, min: 0, max: 999, decimals: 0 };
const rir: StepOptions = { step: 0.5, min: 0, max: 9, decimals: 1 };

describe('stepValue', () => {
  it('adds and subtracts one step', () => {
    expect(stepValue(80, 1, weight)).toBe(82.5);
    expect(stepValue(80, -1, weight)).toBe(77.5);
    expect(stepValue(8, 1, reps)).toBe(9);
    expect(stepValue(2, -1, rir)).toBe(1.5);
  });

  it('clamps at the minimum and maximum', () => {
    expect(stepValue(0, -1, weight)).toBe(0);
    expect(stepValue(1.25, -1, weight)).toBe(0);
    expect(stepValue(999, 1, reps)).toBe(999);
    expect(stepValue(9, 1, rir)).toBe(9);
  });

  it('never shows floating-point noise', () => {
    const tenth: StepOptions = { step: 0.1, min: 0, max: 10, decimals: 1 };
    expect(stepValue(0.2, 1, tenth)).toBe(0.3);
    expect(stepValue(61.25, 1, weight)).toBe(63.75);
  });
});

describe('parseTypedNumber', () => {
  it('reads a dot or a comma as the decimal separator', () => {
    expect(parseTypedNumber('82.5', weight)).toBe(82.5);
    expect(parseTypedNumber('82,5', weight)).toBe(82.5);
    expect(parseTypedNumber(' 61,25 ', weight)).toBe(61.25);
  });

  it('rounds to the allowed decimals', () => {
    expect(parseTypedNumber('82.555', weight)).toBe(82.56);
    expect(parseTypedNumber('8.6', reps)).toBe(9);
  });

  it('clamps to the range', () => {
    expect(parseTypedNumber('1200', weight)).toBe(999.75);
    expect(parseTypedNumber('12', rir)).toBe(9);
  });

  it.each(['', '   ', 'abc', '8..5', '-', '1e3', '-5'])('rejects %j', (text) => {
    expect(parseTypedNumber(text, weight)).toBeNull();
  });
});

describe('formatNumber', () => {
  it('shows no trailing zeros', () => {
    expect(formatNumber(82.5, weight)).toBe('82.5');
    expect(formatNumber(80, weight)).toBe('80');
    expect(formatNumber(61.25, weight)).toBe('61.25');
    expect(formatNumber(1.5, rir)).toBe('1.5');
    expect(formatNumber(0, reps)).toBe('0');
  });
});
