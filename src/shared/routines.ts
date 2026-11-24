import { z } from 'zod';
import { scheduleSchema } from './schedule.ts';
import { repsSchema, rirSchema, weightKgSchema } from './set-values.ts';

/** Routine names: trimmed, 1–80 characters. Not unique, so a name is never refused on sync. */
export const routineNameSchema = z.string().trim().min(1).max(80);

export const MAX_PLANNED_SETS = 30;

export const plannedSetSchema = z.object({
  id: z.uuid(),
  /** Added load in kg (0 = bodyweight); null: left open. */
  weightKg: weightKgSchema.nullable(),
  reps: repsSchema.min(1),
  /** Reps in reserve; null: left open. */
  rir: rirSchema,
});

/** An exercise's planned sets, in order; saved as a whole. */
export const plannedSetsSchema = z
  .array(plannedSetSchema)
  .min(1)
  .max(MAX_PLANNED_SETS)
  .refine((sets) => new Set(sets.map((s) => s.id)).size === sets.length);

export const createRoutineSchema = z.object({ id: z.uuid(), name: routineNameSchema });

export const updateRoutineSchema = z
  .strictObject({ name: routineNameSchema, schedule: scheduleSchema })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Change the name or the schedule.');

export const addRoutineExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  sets: plannedSetsSchema,
});

export const updateRoutineExerciseSchema = z.object({ sets: plannedSetsSchema });

export const routineExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  name: z.string(),
  position: z.number().int(),
  sets: z.array(plannedSetSchema),
});

export const routineSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  schedule: scheduleSchema,
  exercises: z.array(routineExerciseSchema),
});

export const routineListSchema = z.object({ routines: z.array(routineSchema) });

export type PlannedSet = z.infer<typeof plannedSetSchema>;
export type RoutineExercise = z.infer<typeof routineExerciseSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type RoutinePatch = z.infer<typeof updateRoutineSchema>;
