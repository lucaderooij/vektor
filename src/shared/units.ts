/**
 * Weights are stored in kg and shown in the user's unit (Future 2). The pound is exactly
 * 0.45359237 kg by definition (international yard and pound agreement, 1959; NIST Handbook 44,
 * Appendix C). kg is kept to 4 decimals: 0.0001 kg is 0.00022 lb, far below the 0.005 lb
 * display rounding, so a weight typed in pounds always shows the same number again.
 */
export const KG_PER_LB = 0.45359237;

export type WeightUnit = 'kg' | 'lb';

/** Decimals a stored kg value keeps. */
export const KG_DECIMALS = 4;

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** A weight in the given unit as stored kg (4 decimals). */
export function toKg(value: number, unit: WeightUnit): number {
  return round(unit === 'lb' ? value * KG_PER_LB : value, KG_DECIMALS);
}

/** A stored kg weight in the given unit, unrounded (display rounds). */
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kg / KG_PER_LB : kg;
}

const CM_PER_INCH = 2.54; // Exact by definition (international yard and pound agreement, 1959).

/** A height in whole feet and inches; 12 inches carry to a foot. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const total = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(total / 12), inches: total % 12 };
}

/** Feet and inches as cm, 2 decimals (5 ft 11 in is 180.34 cm). */
export function feetInchesToCm(feet: number, inches: number): number {
  return round((feet * 12 + inches) * CM_PER_INCH, 2);
}
