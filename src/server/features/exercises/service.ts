import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm';
import {
  exerciseNameSchema,
  type CreateExercise,
  type Exercise,
} from '../../../shared/exercises.ts';
import { exercises, workoutExercises } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import {
  ApiProblem,
  FOREIGN_KEY_VIOLATION,
  notFound,
  pgErrorCode,
  UNIQUE_VIOLATION,
} from '../../problem.ts';

type Row = typeof exercises.$inferSelect;

function toExercise(row: Row): Exercise {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const nameTaken = () =>
  new ApiProblem(409, 'name_taken', 'An exercise with this name already exists.');

async function findOwned(db: Db, userId: string, id: string): Promise<Row> {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.id, id), eq(exercises.userId, userId)));
  if (!row) throw notFound('Exercise');
  return row;
}

async function assertNameFree(db: Db, userId: string, name: string, exceptId?: string) {
  const [clash] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        eq(exercises.userId, userId),
        sql`lower(${exercises.name}) = lower(${name})`,
        exceptId === undefined ? undefined : ne(exercises.id, exceptId),
      ),
    );
  if (clash) throw nameTaken();
}

export async function listExercises(db: Db, userId: string): Promise<Exercise[]> {
  const rows = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.userId, userId), isNull(exercises.archivedAt)))
    .orderBy(asc(sql`lower(${exercises.name})`), asc(exercises.name));
  return rows.map(toExercise);
}

/** The exercise with this id, when it is the user's; an id in use by someone else is refused. */
async function sentBefore(db: Db, userId: string, id: string): Promise<Exercise | null> {
  const [row] = await db.select().from(exercises).where(eq(exercises.id, id));
  if (!row) return null;
  if (row.userId !== userId) {
    throw new ApiProblem(409, 'id_conflict', 'This id is already in use.');
  }
  return toExercise(row);
}

/** Idempotent: sending the same id again returns the existing exercise unchanged. */
export async function createExercise(
  db: Db,
  userId: string,
  input: CreateExercise,
): Promise<{ exercise: Exercise; created: boolean }> {
  const name = exerciseNameSchema.parse(input.name);

  const sent = await sentBefore(db, userId, input.id);
  if (sent) return { exercise: sent, created: false };

  await assertNameFree(db, userId, name, input.id);
  try {
    const [row] = await db.insert(exercises).values({ id: input.id, userId, name }).returning();
    if (!row) throw new Error('Insert returned no row');
    return { exercise: toExercise(row), created: true };
  } catch (error) {
    if (pgErrorCode(error) !== UNIQUE_VIOLATION) throw error;
    // The same exercise, sent again while the first was still being saved?
    const saved = await sentBefore(db, userId, input.id);
    if (saved) return { exercise: saved, created: false };
    throw nameTaken();
  }
}

export async function renameExercise(
  db: Db,
  userId: string,
  id: string,
  newName: string,
): Promise<Exercise> {
  const name = exerciseNameSchema.parse(newName);
  await findOwned(db, userId, id);
  await assertNameFree(db, userId, name, id);
  try {
    const [row] = await db
      .update(exercises)
      .set({ name })
      .where(and(eq(exercises.id, id), eq(exercises.userId, userId)))
      .returning();
    if (!row) throw notFound('Exercise');
    return toExercise(row);
  } catch (error) {
    if (pgErrorCode(error) === UNIQUE_VIOLATION) throw nameTaken();
    throw error;
  }
}

const inUse = () =>
  new ApiProblem(
    409,
    'exercise_in_use',
    'This exercise is used in a workout and cannot be deleted.',
  );

export async function deleteExercise(db: Db, userId: string, id: string): Promise<void> {
  await findOwned(db, userId, id);
  const [use] = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.exerciseId, id))
    .limit(1);
  if (use) throw inUse();
  try {
    await db.delete(exercises).where(and(eq(exercises.id, id), eq(exercises.userId, userId)));
  } catch (error) {
    if (pgErrorCode(error) === FOREIGN_KEY_VIOLATION) throw inUse();
    throw error;
  }
}
