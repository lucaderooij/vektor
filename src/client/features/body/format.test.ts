import { describe, expect, it } from 'vitest';
import { toKg } from '../../../shared/units.ts';
import { dayLabel, formatBodyValue, formatHeight } from './format.ts';

describe('formatHeight', () => {
  it('is whole cm in metric', () => {
    expect(formatHeight(182, 'kg')).toBe('182 cm');
    expect(formatHeight(180.34, 'kg')).toBe('180 cm');
  });

  it('is feet and inches in imperial', () => {
    expect(formatHeight(180.34, 'lb')).toBe('5 ft 11 in');
    expect(formatHeight(182.88, 'lb')).toBe('6 ft 0 in');
  });
});

describe('formatBodyValue', () => {
  it('is a weight in the chosen unit', () => {
    expect(formatBodyValue('weight', 80.4, 'kg')).toBe('80.4 kg');
    expect(formatBodyValue('weight', toKg(176.4, 'lb'), 'lb')).toBe('176.4 lb');
  });

  it('is body fat in % to 1 decimal, in either unit', () => {
    expect(formatBodyValue('bodyFat', 18, 'kg')).toBe('18%');
    expect(formatBodyValue('bodyFat', 18.5, 'lb')).toBe('18.5%');
  });
});

describe('dayLabel', () => {
  it('has the year only when it is not this one', () => {
    expect(dayLabel('2026-11-24', 'en', '2026-11-26')).toBe('24 Nov');
    expect(dayLabel('2025-11-24', 'en', '2026-11-26')).toBe('24 Nov 2025');
    expect(dayLabel('2026-03-04', 'nl', '2026-11-26')).toBe('4 mrt');
  });

  it('always has the year when asked', () => {
    expect(dayLabel('1995-03-04', 'en', '2026-11-26', { year: true })).toBe('4 Mar 1995');
  });
});
