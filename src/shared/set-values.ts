import { z } from 'zod';
import { KG_DECIMALS } from './units.ts';

/* The numbers of a set, logged (workouts.ts) or planned (routines.ts). */

const hasAtMostDecimals = (decimals: number) => (value: number) =>
  Math.abs(Math.round(value * 10 ** decimals) - value * 10 ** decimals) < 1e-9;

/**
 * Added load in kg: 0 (bodyweight) to 999.75, up to 4 decimals, so a weight entered in pounds
 * keeps its value (see units.ts).
 */
export const weightKgSchema = z.number().min(0).max(999.75).refine(hasAtMostDecimals(KG_DECIMALS));
export const repsSchema = z.number().int().min(0).max(999);
/** Reps in reserve, 0 (failure) to 9 in half steps; null when not recorded. */
export const rirSchema = z
  .number()
  .min(0)
  .max(9)
  .refine((value) => Number.isInteger(value * 2))
  .nullable();
