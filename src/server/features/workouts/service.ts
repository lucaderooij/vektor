import { and, asc, eq, inArray, isNull, max, sql } from 'drizzle-orm';
import { applyOrder } from '../../../shared/order.ts';
import type { PlannedSet } from '../../../shared/routines.ts';
import type {
  SetInput,
  SetPatch,
  WorkoutDetail,
  WorkoutExercise,
  WorkoutSet,
} from '../../../shared/workouts.ts';
import {
  exercises,
  plannedSets,
  routines,
  sets,
  workoutExercises,
  workouts,
} from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import {
  plannedSetValues,
  rirFromRpe,
  rpeValue,
  toPlannedSet,
  weightValue,
} from '../../db/values.ts';
import { ApiProblem, idConflict, notFound, pgErrorCode, UNIQUE_VIOLATION } from '../../problem.ts';

type WorkoutRow = typeof workouts.$inferSelect;
type SetRow = typeof sets.$inferSelect;

function toSet(row: SetRow): WorkoutSet {
  return {
    id: row.id,
    position: row.position,
    weightKg: Number(row.weightKg),
    reps: row.reps,
    rir: rirFromRpe(row.rpe),
  };
}

function setValues(input: SetPatch) {
  return {
    ...(input.weightKg === undefined ? {} : { weightKg: weightValue(input.weightKg) }),
    ...(input.reps === undefined ? {} : { reps: input.reps }),
    ...(input.rir === undefined ? {} : { rpe: rpeValue(input.rir) }),
  };
}

/** Workouts as a whole, in the order given. */
export async function details(db: Db, rows: WorkoutRow[]): Promise<WorkoutDetail[]> {
  if (rows.length === 0) return [];
  const exerciseRows = await db
    .select({
      workoutId: workoutExercises.workoutId,
      id: workoutExercises.id,
      exerciseId: workoutExercises.exerciseId,
      position: workoutExercises.position,
      name: exercises.name,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
    .where(
      inArray(
        workoutExercises.workoutId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(workoutExercises.position));

  const ids = exerciseRows.map((e) => e.id);
  const setRows =
    ids.length === 0
      ? []
      : await db
          .select()
          .from(sets)
          .where(inArray(sets.workoutExerciseId, ids))
          .orderBy(asc(sets.position));
  const plannedRows =
    ids.length === 0
      ? []
      : await db
          .select()
          .from(plannedSets)
          .where(inArray(plannedSets.workoutExerciseId, ids))
          .orderBy(asc(plannedSets.position));

  return rows.map((row) => ({
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    timezone: row.timezone,
    routine: row.routineName === null ? null : { id: row.routineId, name: row.routineName },
    exercises: exerciseRows
      .filter((e) => e.workoutId === row.id)
      .map(({ id, exerciseId, name, position }) => ({
        id,
        exerciseId,
        name,
        position,
        sets: setRows.filter((s) => s.workoutExerciseId === id).map(toSet),
        plannedSets: plannedRows.filter((s) => s.workoutExerciseId === id).map(toPlannedSet),
      })),
  }));
}

async function detail(db: Db, row: WorkoutRow): Promise<WorkoutDetail> {
  const [workout] = await details(db, [row]);
  if (!workout) throw new Error('A workout row without a detail.');
  return workout;
}

async function ownedWorkout(db: Db, userId: string, id: string): Promise<WorkoutRow> {
  const [row] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.id, id), eq(workouts.userId, userId)));
  if (!row) throw notFound('Workout');
  return row;
}

async function ownedWorkoutExercise(db: Db, userId: string, id: string) {
  const [row] = await db
    .select()
    .from(workoutExercises)
    .where(and(eq(workoutExercises.id, id), eq(workoutExercises.userId, userId)));
  if (!row) throw notFound('Workout exercise');
  return row;
}

async function ownedSet(db: Db, userId: string, id: string): Promise<SetRow> {
  const [row] = await db
    .select()
    .from(sets)
    .where(and(eq(sets.id, id), eq(sets.userId, userId)));
  if (!row) throw notFound('Set');
  return row;
}

async function activeWorkoutRow(db: Db, userId: string): Promise<WorkoutRow | undefined> {
  const [row] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), isNull(workouts.endedAt)));
  return row;
}

function inProgress(activeWorkoutId: string) {
  return new ApiProblem(409, 'workout_in_progress', 'Another workout is in progress.', {
    activeWorkoutId,
  });
}

/**
 * Idempotent: the same id again returns the existing workout. One in progress per user. A routine
 * that is gone by now (it may have been started offline) doesn't stop it.
 */
export async function startWorkout(
  db: Db,
  userId: string,
  input: {
    id: string;
    startedAt: string;
    timezone: string;
    routine?: { id: string; name: string } | undefined;
  },
): Promise<{ workout: WorkoutDetail; created: boolean }> {
  const [existing] = await db.select().from(workouts).where(eq(workouts.id, input.id));
  if (existing) {
    if (existing.userId !== userId) throw idConflict();
    return { workout: await detail(db, existing), created: false };
  }

  const active = await activeWorkoutRow(db, userId);
  if (active) throw inProgress(active.id);

  try {
    const row = await db.transaction(async (tx) => {
      const { routine } = input;
      // Locked, so it can't be deleted before the workout refers to it.
      const [known] = routine
        ? await tx
            .select({ id: routines.id })
            .from(routines)
            .where(and(eq(routines.id, routine.id), eq(routines.userId, userId)))
            .for('key share')
        : [];
      const [inserted] = await tx
        .insert(workouts)
        .values({
          id: input.id,
          userId,
          startedAt: new Date(input.startedAt),
          timezone: input.timezone,
          routineId: known?.id ?? null,
          routineName: routine?.name ?? null,
        })
        .returning();
      if (!inserted) throw new Error('Insert returned no row');
      return inserted;
    });
    return { workout: await detail(db, row), created: true };
  } catch (error) {
    // Two starts racing: the partial unique index lets only one through.
    if (pgErrorCode(error) === UNIQUE_VIOLATION) {
      const winner = await activeWorkoutRow(db, userId);
      if (winner) throw inProgress(winner.id);
    }
    throw error;
  }
}

export async function getActiveWorkout(db: Db, userId: string): Promise<WorkoutDetail | null> {
  const row = await activeWorkoutRow(db, userId);
  return row ? detail(db, row) : null;
}

export async function getWorkout(db: Db, userId: string, id: string): Promise<WorkoutDetail> {
  return detail(db, await ownedWorkout(db, userId, id));
}

export async function finishWorkout(
  db: Db,
  userId: string,
  id: string,
  endedAt: string,
): Promise<WorkoutDetail> {
  const row = await ownedWorkout(db, userId, id);
  const end = new Date(endedAt);
  if (end < row.startedAt) {
    throw new ApiProblem(400, 'invalid_input', 'A workout cannot end before it starts.');
  }
  const [count] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .where(eq(workoutExercises.workoutId, id));
  if ((count?.n ?? 0) === 0) {
    throw new ApiProblem(409, 'workout_empty', 'A workout without sets cannot be finished.');
  }
  const [updated] = await db
    .update(workouts)
    .set({ endedAt: end })
    .where(and(eq(workouts.id, id), eq(workouts.userId, userId)))
    .returning();
  if (!updated) throw notFound('Workout');
  return detail(db, updated);
}

export async function deleteWorkout(db: Db, userId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(workouts)
    .where(and(eq(workouts.id, id), eq(workouts.userId, userId)))
    .returning({ id: workouts.id });
  if (deleted.length === 0) throw notFound('Workout');
}

/** The workout exercise with this id, when it is in this workout; elsewhere the id is refused. */
async function sentBefore(
  db: Db,
  userId: string,
  workoutId: string,
  id: string,
): Promise<WorkoutExercise | null> {
  const [row] = await db.select().from(workoutExercises).where(eq(workoutExercises.id, id));
  if (!row) return null;
  if (row.userId !== userId || row.workoutId !== workoutId) throw idConflict();
  const { exercises: all } = await getWorkout(db, userId, workoutId);
  return all.find((e) => e.id === id) ?? null;
}

/** Adds an exercise at the end, with its planned sets when it comes from a routine. */
export async function addWorkoutExercise(
  db: Db,
  userId: string,
  workoutId: string,
  input: { id: string; exerciseId: string; plannedSets?: PlannedSet[] | undefined },
): Promise<{ workoutExercise: WorkoutExercise; created: boolean }> {
  await ownedWorkout(db, userId, workoutId);

  // The database's ownership keys can't cover exercises (library exercises have no owner),
  // so the service checks that the exercise is the user's.
  const [exercise] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.id, input.exerciseId), eq(exercises.userId, userId)));
  if (!exercise) throw notFound('Exercise');

  const sent = await sentBefore(db, userId, workoutId, input.id);
  if (sent) return { workoutExercise: sent, created: false };

  try {
    await db.transaction(async (tx) => {
      const [last] = await tx
        .select({ position: max(workoutExercises.position) })
        .from(workoutExercises)
        .where(eq(workoutExercises.workoutId, workoutId));
      await tx.insert(workoutExercises).values({
        id: input.id,
        userId,
        workoutId,
        exerciseId: exercise.id,
        position: (last?.position ?? -1) + 1,
      });
      if (input.plannedSets) {
        await tx.insert(plannedSets).values(
          input.plannedSets.map((set, position) => ({
            ...plannedSetValues(set, position),
            userId,
            workoutExerciseId: input.id,
          })),
        );
      }
    });
  } catch (error) {
    if (pgErrorCode(error) !== UNIQUE_VIOLATION) throw error;
    // The same exercise, sent again while the first was still being saved?
    const saved = await sentBefore(db, userId, workoutId, input.id);
    if (saved) return { workoutExercise: saved, created: false };
    throw idConflict();
  }
  const added = await sentBefore(db, userId, workoutId, input.id);
  if (!added) throw notFound('Workout exercise');
  return { workoutExercise: added, created: true };
}

export async function removeWorkoutExercise(
  db: Db,
  userId: string,
  workoutId: string,
  id: string,
): Promise<void> {
  const deleted = await db
    .delete(workoutExercises)
    .where(
      and(
        eq(workoutExercises.id, id),
        eq(workoutExercises.workoutId, workoutId),
        eq(workoutExercises.userId, userId),
      ),
    )
    .returning({ id: workoutExercises.id });
  if (deleted.length === 0) throw notFound('Workout exercise');
}

/** Reorders the workout's exercises (see `applyOrder`) and numbers them from 0. */
export async function orderWorkoutExercises(
  db: Db,
  userId: string,
  workoutId: string,
  ids: string[],
): Promise<WorkoutDetail> {
  const workout = await ownedWorkout(db, userId, workoutId);
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: workoutExercises.id, position: workoutExercises.position })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .orderBy(asc(workoutExercises.position));
    for (const [position, row] of applyOrder(rows, ids).entries()) {
      if (row.position === position) continue;
      await tx.update(workoutExercises).set({ position }).where(eq(workoutExercises.id, row.id));
    }
  });
  return detail(db, workout);
}

export async function addSet(
  db: Db,
  userId: string,
  workoutExerciseId: string,
  input: SetInput & { id: string },
): Promise<{ set: WorkoutSet; created: boolean }> {
  await ownedWorkoutExercise(db, userId, workoutExerciseId);

  const [existing] = await db.select().from(sets).where(eq(sets.id, input.id));
  if (existing) {
    if (existing.userId !== userId || existing.workoutExerciseId !== workoutExerciseId) {
      throw idConflict();
    }
    return { set: toSet(existing), created: false };
  }

  const [last] = await db
    .select({ position: max(sets.position) })
    .from(sets)
    .where(eq(sets.workoutExerciseId, workoutExerciseId));

  const [row] = await db
    .insert(sets)
    .values({
      id: input.id,
      userId,
      workoutExerciseId,
      position: (last?.position ?? -1) + 1,
      weightKg: weightValue(input.weightKg),
      reps: input.reps,
      rpe: rpeValue(input.rir),
    })
    .returning();
  if (!row) throw new Error('Insert returned no row');
  return { set: toSet(row), created: true };
}

export async function updateSet(
  db: Db,
  userId: string,
  id: string,
  input: SetPatch,
): Promise<WorkoutSet> {
  const current = await ownedSet(db, userId, id);
  const values = setValues(input);
  if (Object.keys(values).length === 0) return toSet(current);
  const [row] = await db
    .update(sets)
    .set(values)
    .where(and(eq(sets.id, id), eq(sets.userId, userId)))
    .returning();
  if (!row) throw notFound('Set');
  return toSet(row);
}

export async function deleteSet(db: Db, userId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(sets)
    .where(and(eq(sets.id, id), eq(sets.userId, userId)))
    .returning({ id: sets.id });
  if (deleted.length === 0) throw notFound('Set');
}
