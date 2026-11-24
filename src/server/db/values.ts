import { rirToRpe, rpeToRir } from '../../shared/effort.ts';
import { KG_DECIMALS } from '../../shared/units.ts';

/** A set's numbers as the numeric columns hold them: kg to 4 decimals, effort as RPE. */
export const weightValue = (kg: number): string => kg.toFixed(KG_DECIMALS);
export const rpeValue = (rir: number | null): string | null => rirToRpe(rir)?.toFixed(1) ?? null;
export const rirFromRpe = (rpe: string | null): number | null =>
  rpeToRir(rpe === null ? null : Number(rpe));
