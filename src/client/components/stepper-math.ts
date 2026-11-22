/** Range and precision of one number stepper (weight, reps or RIR). */
export interface StepOptions {
  step: number;
  min: number;
  max: number;
  decimals: number;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  // Number.EPSILON nudges values like 82.555 (stored as 82.55499…) to round as written.
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function clamp(value: number, { min, max }: StepOptions): number {
  return Math.min(max, Math.max(min, value));
}

/** One step up (1) or down (-1), clamped to the range and free of floating-point noise. */
export function stepValue(value: number, direction: 1 | -1, options: StepOptions): number {
  return clamp(round(value + direction * options.step, options.decimals), options);
}

// Digits with an optional decimal part; a comma is accepted because iOS shows one on Dutch
// keyboards. No signs, exponents or thousands separators.
const TYPED_NUMBER = /^\d+(?:[.,]\d+)?$/;

/** A typed value as a number in range, or null when it is not a valid entry. */
export function parseTypedNumber(text: string, options: StepOptions): number | null {
  const trimmed = text.trim();
  if (!TYPED_NUMBER.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return clamp(round(value, options.decimals), options);
}

/** The value as shown: rounded to the allowed decimals, without trailing zeros. */
export function formatNumber(value: number, options: StepOptions): string {
  return String(round(value, options.decimals));
}
