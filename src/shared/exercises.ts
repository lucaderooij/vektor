import { z } from 'zod';

/** Exercise names: trimmed, 1–80 characters (design spec, section 7). */
export const exerciseNameSchema = z.string().trim().min(1).max(80);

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
});

export const exerciseListSchema = z.object({ exercises: z.array(exerciseSchema) });

export type CreateExercise = z.infer<typeof createExerciseSchema>;
export type Exercise = z.infer<typeof exerciseSchema>;
