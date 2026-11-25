import { and, asc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Lift, WorkoutDetail, WorkoutRow } from '../../../shared/workouts.ts';
import { sets, workoutExercises, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { details } from './service.ts';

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

/** Every completed workout's row, with what was lifted and its volume (shared/volume.ts), oldest first. */
export async function listWorkoutRows(db: Db, userId: string): Promise<WorkoutRow[]> {
  const done = db
    .select({
      workoutId: workoutExercises.workoutId,
      exerciseId: workoutExercises.exerciseId,
      position: workoutExercises.position,
      setCount: sql<number>`count(*)`.as('set_count'),
      volumeKg: sql<string>`sum(${sets.weightKg} * ${sets.reps})`.as('volume_kg'),
      // Sorted too: distinct arrays of numbers come out in order.
      lifted: sql<Lift['sets']>`coalesce(
        jsonb_agg(distinct jsonb_build_array(${sets.weightKg}, ${sets.reps}))
          filter (where ${sets.reps} > 0), '[]')`.as('lifted'),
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
      lifts: sql<Lift[]>`coalesce(
        json_agg(json_build_object('exerciseId', ${done.exerciseId}, 'sets', ${done.lifted})
          order by ${done.position}) filter (where ${done.exerciseId} is not null), '[]')`,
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
    exerciseCount: row.lifts.length,
    setCount: row.setCount,
    exerciseIds: [...new Set(row.lifts.map((lift) => lift.exerciseId))],
    lifts: row.lifts,
    volumeKg: Number(row.volumeKg),
  }));
}
