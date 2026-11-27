import { z } from 'zod';
import { bodyKindSchema, updateBodyEntrySchema } from '../../shared/body.ts';
import { exerciseLoadSchema } from '../../shared/load.ts';
import { plannedSetsSchema, updateRoutineSchema } from '../../shared/routines.ts';
import { rirSchema } from '../../shared/set-values.ts';
import { settingsPatchSchema } from '../../shared/settings.ts';
import { timezoneSchema } from '../../shared/timezone.ts';
import {
  orderExercisesSchema,
  setInputSchema,
  startWorkoutSchema,
  updateSetSchema,
} from '../../shared/workouts.ts';

const id = z.uuid();
const time = z.iso.datetime({ offset: true });

/**
 * One change made on this device, waiting to reach the server (or recently synced). Every op
 * carries the ids and times it needs, fixed when it was made, so replaying it later sends
 * exactly what the user did.
 */
export const opBodySchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('startWorkout'),
    workoutId: id,
    startedAt: time,
    timezone: z.string(),
    routine: startWorkoutSchema.shape.routine,
  }),
  z.object({ type: z.literal('finishWorkout'), workoutId: id, endedAt: time }),
  z.object({ type: z.literal('deleteWorkout'), workoutId: id }),
  z.object({ type: z.literal('createExercise'), exerciseId: id, name: z.string() }),
  z.object({
    type: z.literal('addWorkoutExercise'),
    workoutId: id,
    workoutExerciseId: id,
    exerciseId: id,
    name: z.string(),
    plannedSets: plannedSetsSchema.optional(),
  }),
  z.object({ type: z.literal('removeWorkoutExercise'), workoutId: id, workoutExerciseId: id }),
  z.object({
    type: z.literal('orderExercises'),
    workoutId: id,
    workoutExerciseIds: orderExercisesSchema.shape.ids,
  }),
  z.object({
    type: z.literal('addSet'),
    workoutId: id,
    workoutExerciseId: id,
    setId: id,
    weightKg: setInputSchema.shape.weightKg,
    reps: setInputSchema.shape.reps,
    rir: rirSchema,
  }),
  z.object({ type: z.literal('updateSet'), workoutId: id, setId: id, patch: updateSetSchema }),
  z.object({ type: z.literal('deleteSet'), workoutId: id, setId: id }),
  z.object({ type: z.literal('createRoutine'), routineId: id, name: z.string() }),
  z.object({ type: z.literal('updateRoutine'), routineId: id, patch: updateRoutineSchema }),
  z.object({ type: z.literal('deleteRoutine'), routineId: id }),
  z.object({
    type: z.literal('addRoutineExercise'),
    routineId: id,
    routineExerciseId: id,
    exerciseId: id,
    name: z.string(),
    sets: plannedSetsSchema,
  }),
  /** An exercise's planned sets, whole. */
  z.object({
    type: z.literal('setPlannedSets'),
    routineId: id,
    routineExerciseId: id,
    sets: plannedSetsSchema,
  }),
  z.object({ type: z.literal('removeRoutineExercise'), routineId: id, routineExerciseId: id }),
  z.object({
    type: z.literal('orderRoutineExercises'),
    routineId: id,
    routineExerciseIds: orderExercisesSchema.shape.ids,
  }),
  /** An exercise becomes a favourite, or no longer is one (Future 9). */
  z.object({ type: z.literal('setFavourite'), exerciseId: id, favourite: z.boolean() }),
  /** The user's load of an exercise: Weights, or Bodyweight with their share (Future 11b-1). */
  z.object({ type: z.literal('setLoad'), exerciseId: id, load: exerciseLoadSchema }),
  z.object({ type: z.literal('updateSettings'), patch: settingsPatchSchema }),
  /** The device timezone, saved automatically (Future 3). Quiet: see `isQuiet`. */
  z.object({ type: z.literal('setTimezone'), timezone: timezoneSchema }),
  /** A weigh-in or body fat entry (Future 11a). */
  z.object({
    type: z.literal('addBodyEntry'),
    entryId: id,
    kind: bodyKindSchema,
    measuredOn: z.iso.date(),
    value: z.number(),
  }),
  z.object({ type: z.literal('updateBodyEntry'), entryId: id, patch: updateBodyEntrySchema }),
  z.object({ type: z.literal('deleteBodyEntry'), entryId: id }),
]);

const opMetaSchema = z.object({
  opId: id,
  /** Creation order: replay and overlay follow it. */
  seq: z.number(),
  status: z.enum(['pending', 'synced', 'rejected']),
  syncedAt: z.number().optional(),
  rejectedCode: z.string().optional(),
  /** Times the server answered this op with a 5xx. */
  serverErrors: z.number().int().optional(),
});

export const opSchema = z.intersection(opBodySchema, opMetaSchema);

export type OpBody = z.infer<typeof opBodySchema>;
export type Op = z.infer<typeof opSchema>;
export type OpOf<T extends OpBody['type']> = Extract<Op, { type: T }>;

/**
 * Changes the app makes by itself rather than the user (the automatic timezone). They sync
 * like any other, but no notice counts them, and a refused one is dropped without asking: the
 * user never made it, so there is nothing for them to keep or discard.
 */
export function isQuiet(op: Pick<Op, 'type'>): boolean {
  return op.type === 'setTimezone';
}

let counter = 0;
let lastMs = 0;

/** A new pending op. `seq` grows strictly within a tab, also within one millisecond. */
export function newOp(body: OpBody, now = Date.now()): Op {
  if (now !== lastMs) {
    lastMs = now;
    counter = 0;
  }
  const seq = now * 1000 + Math.min(counter++, 999);
  return { ...body, opId: crypto.randomUUID(), seq, status: 'pending' };
}

/** The time an op was made, from its `seq`. */
export function opTime(op: Op): string {
  return new Date(Math.floor(op.seq / 1000)).toISOString();
}
