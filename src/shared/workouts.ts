import { z } from 'zod';
import { KG_DECIMALS } from './units.ts';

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

export const setInputSchema = z.object({
  weightKg: weightKgSchema,
  reps: repsSchema,
  rir: rirSchema,
});

export const createSetSchema = setInputSchema.extend({ id: z.uuid() });
export const updateSetSchema = setInputSchema.partial();

export const startWorkoutSchema = z.object({
  id: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  timezone: z.string().min(1).max(64),
});

export const finishWorkoutSchema = z.object({
  endedAt: z.iso.datetime({ offset: true }),
});

export const addWorkoutExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
});

/** A new exercise order (workout exercise ids): see `applyOrder`. */
export const orderExercisesSchema = z.object({
  ids: z
    .array(z.uuid())
    .min(1)
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length),
});

export const workoutSetSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  weightKg: z.number(),
  reps: z.number().int(),
  rir: z.number().nullable(),
});

export const workoutExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  name: z.string(),
  position: z.number().int(),
  sets: z.array(workoutSetSchema),
});

export const workoutDetailSchema = z.object({
  id: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }).nullable(),
  timezone: z.string(),
  exercises: z.array(workoutExerciseSchema),
});

export const activeWorkoutSchema = z.object({ workout: workoutDetailSchema.nullable() });

export type SetInput = z.infer<typeof setInputSchema>;
export type SetPatch = z.infer<typeof updateSetSchema>;
export type WorkoutSet = z.infer<typeof workoutSetSchema>;
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;
export type WorkoutDetail = z.infer<typeof workoutDetailSchema>;

export const workoutSummarySchema = z.object({
  id: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
  timezone: z.string(),
  exerciseCount: z.number().int(),
  setCount: z.number().int(),
});

export const workoutHistoryPageSchema = z.object({
  workouts: z.array(workoutSummarySchema),
  /** Pass back to get the next page; null on the last page. */
  nextCursor: z.string().nullable(),
});

export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;
export type WorkoutHistoryPage = z.infer<typeof workoutHistoryPageSchema>;

/** An exercise's sets in the most recent completed workout that has any. */
export const lastTimeSchema = z.object({
  exerciseId: z.uuid(),
  workoutId: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  timezone: z.string(),
  sets: z.array(
    z.object({ weightKg: z.number(), reps: z.number().int(), rir: z.number().nullable() }),
  ),
});

export const lastTimesSchema = z.object({ lastTimes: z.array(lastTimeSchema) });

export type LastTime = z.infer<typeof lastTimeSchema>;
