import { z } from 'zod';
import { exerciseLoadSchema } from './load.ts';

/** Exercise names: trimmed, 1–80 characters (design spec, section 7). */
export const exerciseNameSchema = z.string().trim().min(1).max(80);

/** How many exercises can be favourites at once: Progress shows their records (the owner). */
export const MAX_FAVOURITES = 3;

export const createExerciseSchema = z.object({
  id: z.uuid(),
  name: exerciseNameSchema,
});

export const renameExerciseSchema = z.object({
  name: exerciseNameSchema,
});

export const exerciseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  /** Only in the list; absent in one saved before Future 9. */
  favourite: z.boolean().optional(),
  /** The user's load (Future 11b-1); only in the list, absent in one saved before it: Weights. */
  load: exerciseLoadSchema.optional(),
});

export const exerciseListSchema = z.object({ exercises: z.array(exerciseSchema) });

export type CreateExercise = z.infer<typeof createExerciseSchema>;
export type Exercise = z.infer<typeof exerciseSchema>;
