import { describe, expect, it } from 'vitest';
import { formatVolume } from './format.ts';

describe('formatVolume', () => {
  it.each([
    [0, 'kg', '0'],
    [999.4, 'kg', '999'],
    [999.5, 'kg', '1\u00a0000'],
    [12600, 'kg', '12\u00a0600'],
    [1234567, 'kg', '1\u00a0234\u00a0567'],
    [100, 'lb', '220'],
  ] as const)('shows %s kg in %s as %s', (kg, unit, text) => {
    expect(formatVolume(kg, unit)).toBe(text);
  });
});
