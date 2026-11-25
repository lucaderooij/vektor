import { z } from 'zod';
import { plannedSetSchema, plannedSetsSchema, routineNameSchema } from './routines.ts';
import { repsSchema, rirSchema, weightKgSchema } from './set-values.ts';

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
  /** The routine it is started from; the name as it is now. */
  routine: z.object({ id: z.uuid(), name: routineNameSchema }).optional(),
});

export const finishWorkoutSchema = z.object({
  endedAt: z.iso.datetime({ offset: true }),
});

export const addWorkoutExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  /** What the routine plans for it: copied, so the workout keeps its plan. */
  plannedSets: plannedSetsSchema.optional(),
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
  /** In order; none (or absent, from a version before Future 6): not planned. */
  plannedSets: z.array(plannedSetSchema).optional(),
});

/** The routine a workout was started from, by its name then; without an id once it is gone. */
export const workoutRoutineSchema = z.object({ id: z.uuid().nullable(), name: z.string() });

export const workoutDetailSchema = z.object({
  id: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }).nullable(),
  timezone: z.string(),
  /** Null (or absent, from a version before Future 6): a free-form workout. */
  routine: workoutRoutineSchema.nullable().optional(),
  exercises: z.array(workoutExerciseSchema),
});

export const activeWorkoutSchema = z.object({ workout: workoutDetailSchema.nullable() });

/** Completed workouts as a whole, oldest first. */
export const recentWorkoutsSchema = z.object({ workouts: z.array(workoutDetailSchema) });

export type SetInput = z.infer<typeof setInputSchema>;
export type SetPatch = z.infer<typeof updateSetSchema>;
export type WorkoutSet = z.infer<typeof workoutSetSchema>;
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;
export type WorkoutRoutine = z.infer<typeof workoutRoutineSchema>;
export type WorkoutDetail = z.infer<typeof workoutDetailSchema>;

const workoutSummarySchema = z.object({
  id: z.uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
  timezone: z.string(),
  /** Null: a free-form workout. */
  routineName: z.string().nullable(),
  /** Exercises that have sets: a planned one nobody did isn't one that was done. */
  exerciseCount: z.number().int(),
  setCount: z.number().int(),
});

export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;

/** An exercise of a workout: each weight (kg) × reps it was done for once, lightest first. */
const liftSchema = z.object({
  exerciseId: z.uuid(),
  sets: z.array(z.tuple([z.number(), z.number().int()])),
});

/** What History and the Progress tab need of a completed workout. */
export const workoutRowSchema = workoutSummarySchema.extend({
  /** With a name but no id, the routine is gone. */
  routineId: z.uuid().nullable(),
  /** The exercises that have sets, each once. */
  exerciseIds: z.array(z.uuid()),
  /** Per exercise that has sets, without those of 0 reps; absent from before Future 9. */
  lifts: z.array(liftSchema).optional(),
  volumeKg: z.number(),
});

/** Every completed workout, oldest first. */
export const workoutRowsSchema = z.object({ workouts: z.array(workoutRowSchema) });

export type Lift = z.infer<typeof liftSchema>;
export type WorkoutRow = z.infer<typeof workoutRowSchema>;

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
