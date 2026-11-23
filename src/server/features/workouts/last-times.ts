import { and, asc, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { rpeToRir } from '../../../shared/effort.ts';
import type { LastTime } from '../../../shared/workouts.ts';
import { sets, workoutExercises, workouts } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';

/** Per exercise, its sets in the newest completed workout where it has any. */
export async function listLastTimes(db: Db, userId: string): Promise<LastTime[]> {
  const latest = await db
    .selectDistinctOn([workoutExercises.exerciseId], {
      exerciseId: workoutExercises.exerciseId,
      workoutId: workouts.id,
      startedAt: workouts.startedAt,
      timezone: workouts.timezone,
    })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .innerJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id))
    .where(and(eq(workouts.userId, userId), isNotNull(workouts.endedAt)))
    .orderBy(workoutExercises.exerciseId, desc(workouts.startedAt), desc(workouts.id));
  if (latest.length === 0) return [];

  const rows = await db
    .select({
      exerciseId: workoutExercises.exerciseId,
      workoutId: workoutExercises.workoutId,
      weightKg: sets.weightKg,
      reps: sets.reps,
      rpe: sets.rpe,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .where(
      and(
        eq(workoutExercises.userId, userId),
        inArray(workoutExercises.workoutId, [...new Set(latest.map((l) => l.workoutId))]),
      ),
    )
    .orderBy(asc(workoutExercises.position), asc(sets.position));

  return latest.map((l) => ({
    exerciseId: l.exerciseId,
    workoutId: l.workoutId,
    startedAt: l.startedAt.toISOString(),
    timezone: l.timezone,
    sets: rows
      .filter((row) => row.exerciseId === l.exerciseId && row.workoutId === l.workoutId)
      .map((row) => ({
        weightKg: Number(row.weightKg),
        reps: row.reps,
        rir: rpeToRir(row.rpe === null ? null : Number(row.rpe)),
      })),
  }));
}
