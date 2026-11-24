import { and, asc, eq, inArray, max, sql } from 'drizzle-orm';
import { applyOrder } from '../../../shared/order.ts';
import type {
  PlannedSet,
  Routine,
  RoutineExercise,
  RoutinePatch,
} from '../../../shared/routines.ts';
import type { Schedule } from '../../../shared/schedule.ts';
import { exercises, routineExercises, routines, routineSets } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { rirFromRpe, rpeValue, weightValue } from '../../db/values.ts';
import { idConflict, notFound, pgErrorCode, UNIQUE_VIOLATION } from '../../problem.ts';

type RoutineRow = typeof routines.$inferSelect;
type SetRow = typeof routineSets.$inferSelect;

/** A schedule from its columns; a check keeps exactly those of its kind filled. */
function toSchedule(row: RoutineRow): Schedule {
  switch (row.scheduleKind) {
    case 'none':
      return { kind: 'none' };
    case 'weekdays':
      return { kind: 'weekdays', days: row.scheduleWeekdays ?? [] };
    case 'interval':
      return {
        kind: 'interval',
        everyDays: row.scheduleIntervalDays ?? 1,
        startDate: row.scheduleStart ?? '',
      };
  }
}

function scheduleValues(schedule: Schedule) {
  return {
    scheduleKind: schedule.kind,
    scheduleWeekdays: schedule.kind === 'weekdays' ? schedule.days : null,
    scheduleIntervalDays: schedule.kind === 'interval' ? schedule.everyDays : null,
    scheduleStart: schedule.kind === 'interval' ? schedule.startDate : null,
  };
}

function toPlannedSet(row: SetRow): PlannedSet {
  return {
    id: row.id,
    weightKg: row.weightKg === null ? null : Number(row.weightKg),
    reps: row.reps,
    rir: rirFromRpe(row.rpe),
  };
}

const setRows = (userId: string, routineExerciseId: string, sets: PlannedSet[]) =>
  sets.map((set, position) => ({
    id: set.id,
    userId,
    routineExerciseId,
    position,
    weightKg: set.weightKg === null ? null : weightValue(set.weightKg),
    reps: set.reps,
    rpe: rpeValue(set.rir),
  }));

/** The routines with their exercises and planned sets, in the rows' order. */
async function details(db: Db, rows: RoutineRow[]): Promise<Routine[]> {
  if (rows.length === 0) return [];
  const exerciseRows = await db
    .select({
      id: routineExercises.id,
      routineId: routineExercises.routineId,
      exerciseId: routineExercises.exerciseId,
      name: exercises.name,
      position: routineExercises.position,
    })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(
      inArray(
        routineExercises.routineId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(routineExercises.position), asc(routineExercises.createdAt));

  const sets =
    exerciseRows.length === 0
      ? []
      : await db
          .select()
          .from(routineSets)
          .where(
            inArray(
              routineSets.routineExerciseId,
              exerciseRows.map((e) => e.id),
            ),
          )
          .orderBy(asc(routineSets.position));
  const setsOf = Map.groupBy(sets, (s) => s.routineExerciseId);
  const exercisesOf = Map.groupBy(exerciseRows, (e) => e.routineId);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    schedule: toSchedule(row),
    exercises: (exercisesOf.get(row.id) ?? []).map((e) => ({
      id: e.id,
      exerciseId: e.exerciseId,
      name: e.name,
      position: e.position,
      sets: (setsOf.get(e.id) ?? []).map(toPlannedSet),
    })),
  }));
}

async function detail(db: Db, row: RoutineRow): Promise<Routine> {
  const [routine] = await details(db, [row]);
  if (!routine) throw notFound('Routine');
  return routine;
}

async function ownedRoutine(db: Db, userId: string, id: string): Promise<RoutineRow> {
  const [row] = await db
    .select()
    .from(routines)
    .where(and(eq(routines.id, id), eq(routines.userId, userId)));
  if (!row) throw notFound('Routine');
  return row;
}

async function routineExercise(
  db: Db,
  userId: string,
  routineId: string,
  id: string,
): Promise<RoutineExercise> {
  const routine = await detail(db, await ownedRoutine(db, userId, routineId));
  const found = routine.exercises.find((e) => e.id === id);
  if (!found) throw notFound('Routine exercise');
  return found;
}

export async function listRoutines(db: Db, userId: string): Promise<Routine[]> {
  const rows = await db
    .select()
    .from(routines)
    .where(eq(routines.userId, userId))
    .orderBy(asc(sql`lower(${routines.name})`), asc(routines.name), asc(routines.id));
  return details(db, rows);
}

/** Idempotent: the same id again returns the existing routine unchanged. */
export async function createRoutine(
  db: Db,
  userId: string,
  input: { id: string; name: string },
): Promise<{ routine: Routine; created: boolean }> {
  const [row] = await db
    .insert(routines)
    .values({ id: input.id, userId, name: input.name })
    .onConflictDoNothing({ target: routines.id })
    .returning();
  if (row) return { routine: await detail(db, row), created: true };

  const [existing] = await db.select().from(routines).where(eq(routines.id, input.id));
  if (!existing) throw notFound('Routine');
  if (existing.userId !== userId) throw idConflict();
  return { routine: await detail(db, existing), created: false };
}

export async function updateRoutine(
  db: Db,
  userId: string,
  id: string,
  patch: RoutinePatch,
): Promise<Routine> {
  const [row] = await db
    .update(routines)
    .set({
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.schedule === undefined ? {} : scheduleValues(patch.schedule)),
    })
    .where(and(eq(routines.id, id), eq(routines.userId, userId)))
    .returning();
  if (!row) throw notFound('Routine');
  return detail(db, row);
}

/** Its exercises and planned sets go with it; workouts are never touched. */
export async function deleteRoutine(db: Db, userId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(routines)
    .where(and(eq(routines.id, id), eq(routines.userId, userId)))
    .returning({ id: routines.id });
  if (deleted.length === 0) throw notFound('Routine');
}

/** The routine exercise with this id, when it is in this routine; elsewhere the id is refused. */
async function sentBefore(
  db: Db,
  userId: string,
  routineId: string,
  id: string,
): Promise<RoutineExercise | null> {
  const [row] = await db.select().from(routineExercises).where(eq(routineExercises.id, id));
  if (!row) return null;
  if (row.userId !== userId || row.routineId !== routineId) throw idConflict();
  return routineExercise(db, userId, routineId, id);
}

/** Adds an exercise with its planned sets at the end. Idempotent like every create. */
export async function addRoutineExercise(
  db: Db,
  userId: string,
  routineId: string,
  input: { id: string; exerciseId: string; sets: PlannedSet[] },
): Promise<{ routineExercise: RoutineExercise; created: boolean }> {
  await ownedRoutine(db, userId, routineId);

  // The database's ownership keys can't cover exercises (library exercises have no owner),
  // so the service checks that the exercise is the user's.
  const [exercise] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.id, input.exerciseId), eq(exercises.userId, userId)));
  if (!exercise) throw notFound('Exercise');

  const sent = await sentBefore(db, userId, routineId, input.id);
  if (sent) return { routineExercise: sent, created: false };

  try {
    await db.transaction(async (tx) => {
      const [last] = await tx
        .select({ position: max(routineExercises.position) })
        .from(routineExercises)
        .where(eq(routineExercises.routineId, routineId));
      await tx.insert(routineExercises).values({
        id: input.id,
        userId,
        routineId,
        exerciseId: exercise.id,
        position: (last?.position ?? -1) + 1,
      });
      await tx.insert(routineSets).values(setRows(userId, input.id, input.sets));
    });
  } catch (error) {
    if (pgErrorCode(error) !== UNIQUE_VIOLATION) throw error;
    // The same exercise, sent again while the first was still being saved?
    const saved = await sentBefore(db, userId, routineId, input.id);
    if (saved) return { routineExercise: saved, created: false };
    throw idConflict();
  }
  return {
    routineExercise: await routineExercise(db, userId, routineId, input.id),
    created: true,
  };
}

/** Replaces an exercise's planned sets as a whole; repeating it changes nothing. */
export async function setPlannedSets(
  db: Db,
  userId: string,
  routineId: string,
  id: string,
  sets: PlannedSet[],
): Promise<RoutineExercise> {
  await routineExercise(db, userId, routineId, id);
  try {
    await db.transaction(async (tx) => {
      // Two replacements at once take turns: without the lock both could insert.
      await tx
        .select({ id: routineExercises.id })
        .from(routineExercises)
        .where(eq(routineExercises.id, id))
        .for('update');
      await tx.delete(routineSets).where(eq(routineSets.routineExerciseId, id));
      await tx.insert(routineSets).values(setRows(userId, id, sets));
    });
  } catch (error) {
    if (pgErrorCode(error) === UNIQUE_VIOLATION) throw idConflict();
    throw error;
  }
  return routineExercise(db, userId, routineId, id);
}

export async function removeRoutineExercise(
  db: Db,
  userId: string,
  routineId: string,
  id: string,
): Promise<void> {
  const deleted = await db
    .delete(routineExercises)
    .where(
      and(
        eq(routineExercises.id, id),
        eq(routineExercises.routineId, routineId),
        eq(routineExercises.userId, userId),
      ),
    )
    .returning({ id: routineExercises.id });
  if (deleted.length === 0) throw notFound('Routine exercise');
}

/** Reorders the routine's exercises (see `applyOrder`) and numbers them from 0. */
export async function orderRoutineExercises(
  db: Db,
  userId: string,
  routineId: string,
  ids: string[],
): Promise<Routine> {
  const routine = await ownedRoutine(db, userId, routineId);
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: routineExercises.id, position: routineExercises.position })
      .from(routineExercises)
      .where(eq(routineExercises.routineId, routineId))
      .orderBy(asc(routineExercises.position), asc(routineExercises.createdAt));
    for (const [position, row] of applyOrder(rows, ids).entries()) {
      if (row.position === position) continue;
      await tx.update(routineExercises).set({ position }).where(eq(routineExercises.id, row.id));
    }
  });
  return detail(db, routine);
}
