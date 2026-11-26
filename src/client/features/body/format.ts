import { BODY_RANGES, type BodyKind } from '../../../shared/body.ts';
import { HEIGHT_CM, REMINDER_DAYS } from '../../../shared/settings.ts';
import { cmToFeetInches, fromKg, type WeightUnit } from '../../../shared/units.ts';
import { formatNumber, type StepOptions } from '../../components/stepper-math.ts';
import { displayLocale } from '../workouts/format.ts';

/*
 * The body profile's numbers (Future 11a). Bodyweight is entered to 0.1 kg (0.2 lb steps), body
 * fat in half percents (builder's calls, 2026-11-26).
 */

const LB_RANGE = {
  min: Math.ceil(fromKg(BODY_RANGES.weight.min, 'lb') * 10) / 10,
  max: Math.floor(fromKg(BODY_RANGES.weight.max, 'lb') * 10) / 10,
};

export const BODY_STEPS: Record<BodyKind, Record<WeightUnit, StepOptions>> = {
  weight: {
    kg: { step: 0.1, min: BODY_RANGES.weight.min, max: BODY_RANGES.weight.max, decimals: 1 },
    lb: { step: 0.2, ...LB_RANGE, decimals: 1 },
  },
  bodyFat: {
    kg: { step: 0.5, min: BODY_RANGES.bodyFat.min, max: BODY_RANGES.bodyFat.max, decimals: 1 },
    lb: { step: 0.5, min: BODY_RANGES.bodyFat.min, max: BODY_RANGES.bodyFat.max, decimals: 1 },
  },
};

/** Where the field starts without an entry yet. */
export const BODY_START: Record<BodyKind, Record<WeightUnit, number>> = {
  weight: { kg: 75, lb: 165 },
  bodyFat: { kg: 20, lb: 20 },
};

export const HEIGHT_STEPS = {
  cm: { step: 1, min: HEIGHT_CM.min, max: HEIGHT_CM.max, decimals: 0 },
  feet: { step: 1, min: 3, max: 8, decimals: 0 },
  inches: { step: 1, min: 0, max: 11, decimals: 0 },
} satisfies Record<string, StepOptions>;

export const REMINDER_STEPS: StepOptions = { step: 1, ...REMINDER_DAYS, decimals: 0 };

/** "182 cm", or "5 ft 11 in" with imperial. */
export function formatHeight(cm: number, unit: WeightUnit): string {
  if (unit === 'kg') return `${String(Math.round(cm))} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${String(feet)} ft ${String(inches)} in`;
}

/** An entry's value as shown: "80.4 kg", "176.4 lb" or "18.5%". */
export function formatBodyValue(kind: BodyKind, value: number, unit: WeightUnit): string {
  const steps = BODY_STEPS[kind][unit];
  if (kind === 'bodyFat') return `${formatNumber(value, steps)}%`;
  return `${formatNumber(fromKg(value, unit), steps)} ${unit}`;
}

/** A day ("YYYY-MM-DD") as "24 Nov"; with the year when it isn't today's, or when asked. */
export function dayLabel(
  day: string,
  language: string,
  today: string,
  { year = false }: { year?: boolean } = {},
): string {
  return new Intl.DateTimeFormat(displayLocale(language), {
    day: 'numeric',
    month: 'short',
    ...(year || day.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}
