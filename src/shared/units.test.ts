import { describe, expect, it } from 'vitest';
import { cmToFeetInches, feetInchesToCm, fromKg, KG_PER_LB, toKg } from './units.ts';

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

describe('weight units', () => {
  it('uses the exact international pound', () => {
    expect(KG_PER_LB).toBe(0.45359237);
  });

  it('stores 45 lb as 20.4117 kg', () => {
    expect(toKg(45, 'lb')).toBe(20.4117);
  });

  it('passes kg through, kept to 4 decimals', () => {
    expect(toKg(82.5, 'kg')).toBe(82.5);
    expect(fromKg(82.5, 'kg')).toBe(82.5);
    expect(toKg(61.123456, 'kg')).toBe(61.1235);
  });

  it('shows 20.4117 kg as 45 lb', () => {
    expect(round2(fromKg(20.4117, 'lb'))).toBe(45);
  });

  it('every lb value with up to 2 decimals survives the round trip', () => {
    const broken: number[] = [];
    for (let hundredths = 0; hundredths <= 220_400; hundredths++) {
      const lb = hundredths / 100;
      if (round2(fromKg(toKg(lb, 'lb'), 'lb')) !== lb) broken.push(lb);
    }
    expect(broken).toEqual([]);
  });

  it('the largest imperial value fits the kg limit', () => {
    expect(toKg(2204, 'lb')).toBeLessThanOrEqual(999.75);
  });
});

describe('heights in feet and inches', () => {
  it('shows every whole inch from 3 ft 4 in to 8 ft 2 in the same again', () => {
    for (let total = 40; total <= 98; total++) {
      const feet = Math.floor(total / 12);
      const inches = total % 12;
      expect(cmToFeetInches(feetInchesToCm(feet, inches))).toEqual({ feet, inches });
    }
  });

  it('carries 12 inches to a foot', () => {
    expect(cmToFeetInches(182)).toEqual({ feet: 6, inches: 0 });
  });

  it('keeps cm to 2 decimals', () => {
    expect(feetInchesToCm(5, 11)).toBe(180.34);
  });
});
