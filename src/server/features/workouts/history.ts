import { and, asc, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { WorkoutDetail, WorkoutHistoryPage, WorkoutRow } from '../../../shared/workouts.ts';
import { sets, workoutExercises, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { details } from './service.ts';

export const HISTORY_PAGE_SIZE = 20;

// Keyset cursor: the last row's (started_at, id), so equal start times still page correctly.
const cursorSchema = z.object({ s: z.iso.datetime({ offset: true }), i: z.uuid() });
type Cursor = z.infer<typeof cursorSchema>;

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeCursor(text: string): Cursor {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(text, 'base64url').toString('utf8')));
  } catch {
    throw new ApiProblem(400, 'invalid_input', 'The cursor is not valid.');
  }
}

/** Completed workouts, newest first, with their routine, and exercise and set counts. */
export async function listCompletedWorkouts(
  db: Db,
  userId: string,
  cursor: string | null,
  pageSize = HISTORY_PAGE_SIZE,
): Promise<WorkoutHistoryPage> {
  const after = cursor === null ? null : decodeCursor(cursor);

  const rows = await db
    .select({
      id: workouts.id,
      startedAt: workouts.startedAt,
      endedAt: workouts.endedAt,
      timezone: workouts.timezone,
      routineName: workouts.routineName,
      // Raw, fully qualified SQL: Drizzle leaves column names unqualified in single-table selects.
      exerciseCount: sql<number>`(
        select count(distinct we.id)::int from workout_exercises we
        inner join sets s on s.workout_exercise_id = we.id
        where we.workout_id = "workouts"."id"
      )`,
      setCount: sql<number>`(
        select count(*)::int from sets s
        inner join workout_exercises we on we.id = s.workout_exercise_id
        where we.workout_id = "workouts"."id"
      )`,
    })
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        isNotNull(workouts.endedAt),
        after === null
          ? undefined
          : sql`(${workouts.startedAt}, ${workouts.id}) < (${after.s}::timestamptz, ${after.i}::uuid)`,
      ),
    )
    .orderBy(desc(workouts.startedAt), desc(workouts.id))
    .limit(pageSize + 1);

  const page = rows.slice(0, pageSize);
  const last = page.at(-1);
  return {
    workouts: page.map((row) => ({
      id: row.id,
      startedAt: row.startedAt.toISOString(),
      endedAt: (row.endedAt ?? row.startedAt).toISOString(),
      timezone: row.timezone,
      routineName: row.routineName,
      exerciseCount: row.exerciseCount,
      setCount: row.setCount,
    })),
    nextCursor:
      rows.length > pageSize && last
        ? encodeCursor({ s: last.startedAt.toISOString(), i: last.id })
        : null,
  };
}

const instantSchema = z.iso.datetime({ offset: true });

export function parseFrom(text: string | undefined): Date {
  const parsed = instantSchema.safeParse(text);
  if (!parsed.success) throw new ApiProblem(400, 'invalid_input', 'from must be a date and time.');
  return new Date(parsed.data);
}

/** The completed workouts started since a moment (which counts) as a whole, oldest first. */
export async function listCompletedSince(
  db: Db,
  userId: string,
  from: Date,
): Promise<WorkoutDetail[]> {
  const rows = await db
    .select()
    .from(workouts)
    .where(
      and(eq(workouts.userId, userId), isNotNull(workouts.endedAt), gte(workouts.startedAt, from)),
    )
    .orderBy(asc(workouts.startedAt), asc(workouts.id));
  return details(db, rows);
}

/** Every completed workout's row, with its volume (shared/volume.ts), oldest first. */
export async function listWorkoutRows(db: Db, userId: string): Promise<WorkoutRow[]> {
  const done = db
    .select({
      workoutId: workoutExercises.workoutId,
      exerciseId: workoutExercises.exerciseId,
      position: workoutExercises.position,
      setCount: sql<number>`count(*)`.as('set_count'),
      volumeKg: sql<string>`sum(${sets.weightKg} * ${sets.reps})`.as('volume_kg'),
    })
    .from(workoutExercises)
    .innerJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id))
    .groupBy(workoutExercises.id)
    .as('done');
  const rows = await db
    .select({
      id: workouts.id,
      startedAt: workouts.startedAt,
      endedAt: workouts.endedAt,
      timezone: workouts.timezone,
      routineId: workouts.routineId,
      routineName: workouts.routineName,
      setCount: sql<number>`coalesce(sum(${done.setCount}), 0)::int`,
      exerciseIds: sql<string[] | null>`json_agg(${done.exerciseId} order by ${done.position})
        filter (where ${done.exerciseId} is not null)`,
      volumeKg: sql<string>`coalesce(sum(${done.volumeKg}), 0)`,
    })
    .from(workouts)
    // A left join: a workout without sets is still one that was completed.
    .leftJoin(done, eq(done.workoutId, workouts.id))
    .where(and(eq(workouts.userId, userId), isNotNull(workouts.endedAt)))
    .groupBy(workouts.id)
    .orderBy(asc(workouts.startedAt), asc(workouts.id));
  return rows.map((row) => ({
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    endedAt: (row.endedAt ?? row.startedAt).toISOString(),
    timezone: row.timezone,
    routineId: row.routineId,
    routineName: row.routineName,
    exerciseCount: row.exerciseIds?.length ?? 0,
    setCount: row.setCount,
    exerciseIds: [...new Set(row.exerciseIds)],
    volumeKg: Number(row.volumeKg),
  }));
}
