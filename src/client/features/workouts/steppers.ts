import type { EffortUnit } from '../../../shared/settings.ts';
import type { WeightUnit } from '../../../shared/units.ts';
import type { StepOptions } from '../../components/stepper-math.ts';

// Design spec, section 9: ±2.5 kg, ±1 rep, ±0.5 effort; any value can also be typed.
// Imperial (Future 2): ±5 lb (a 2.5 lb plate per side), up to 2204 lb (≤ 999.75 kg).
const WEIGHT: Record<WeightUnit, StepOptions> = {
  kg: { step: 2.5, min: 0, max: 999.75, decimals: 2 },
  lb: { step: 5, min: 0, max: 2204, decimals: 2 },
};

/**
 * Effort in half steps. RIR runs 0 (failure) to 9, RPE 1 to 10 (RIR = 10 − RPE, Zourdos et al.
 * 2016). + on an empty field starts at a typical working-set effort: RIR 2, which is RPE 8.
 */
const EFFORT: Record<EffortUnit, { options: StepOptions; startAt: number }> = {
  rir: { options: { step: 0.5, min: 0, max: 9, decimals: 1 }, startAt: 2 },
  rpe: { options: { step: 0.5, min: 1, max: 10, decimals: 1 }, startAt: 8 },
};

export const weightOptions = (unit: WeightUnit): StepOptions => WEIGHT[unit];
export const effortOptions = (unit: EffortUnit) => EFFORT[unit];
export const repsOptions: StepOptions = { step: 1, min: 0, max: 999, decimals: 0 };
/** A planned set has at least one rep. */
export const plannedRepsOptions: StepOptions = { ...repsOptions, min: 1 };
