import { and, eq } from 'drizzle-orm';
import type { ExerciseLoad } from '../../../shared/load.ts';
import { exerciseLoads } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { findOwned } from './service.ts';

/**
 * Sets the user's load of an exercise (Future 11b-1), replacing what was there; Weights removes the
 * row. Idempotent. The exercise must be the user's.
 */
export async function setLoad(
  db: Db,
  userId: string,
  exerciseId: string,
  load: ExerciseLoad,
): Promise<void> {
  await findOwned(db, userId, exerciseId);
  if (load.kind === 'weights') {
    await db
      .delete(exerciseLoads)
      .where(and(eq(exerciseLoads.userId, userId), eq(exerciseLoads.exerciseId, exerciseId)));
    return;
  }
  const values = { sharePct: load.sharePct, origin: load.origin, studyRow: load.studyRow };
  await db
    .insert(exerciseLoads)
    .values({ userId, exerciseId, ...values })
    .onConflictDoUpdate({ target: [exerciseLoads.userId, exerciseLoads.exerciseId], set: values });
}
