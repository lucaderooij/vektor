import type { StepOptions } from '../../components/stepper-math.ts';

// Design spec, section 9: ±2.5 kg, ±1 rep, ±0.5 RIR; any value can also be typed.
export const weightOptions: StepOptions = { step: 2.5, min: 0, max: 999.75, decimals: 2 };
export const repsOptions: StepOptions = { step: 1, min: 0, max: 999, decimals: 0 };
export const rirOptions: StepOptions = { step: 0.5, min: 0, max: 9, decimals: 1 };
/** + on an empty RIR starts here (a typical working-set effort). */
export const RIR_START = 2;
