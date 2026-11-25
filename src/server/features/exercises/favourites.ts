import { and, eq } from 'drizzle-orm';
import { MAX_FAVOURITES } from '../../../shared/exercises.ts';
import { favouriteExercises, users } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem } from '../../problem.ts';
import { findOwned } from './service.ts';

/** Idempotent: one that is a favourite already stays it. */
export async function addFavourite(db: Db, userId: string, exerciseId: string): Promise<void> {
  await findOwned(db, userId, exerciseId);
  await db.transaction(async (tx) => {
    // Two at once take turns: without the lock both could get the last place.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
    const chosen = await tx
      .select({ exerciseId: favouriteExercises.exerciseId })
      .from(favouriteExercises)
      .where(eq(favouriteExercises.userId, userId));
    if (chosen.some((favourite) => favourite.exerciseId === exerciseId)) return;
    if (chosen.length >= MAX_FAVOURITES) {
      throw new ApiProblem(
        409,
        'too_many_favourites',
        `At most ${String(MAX_FAVOURITES)} exercises can be favourites.`,
      );
    }
    await tx.insert(favouriteExercises).values({ userId, exerciseId });
  });
}

/** Idempotent, also for an exercise that is gone: its favourite went with it. */
export async function removeFavourite(db: Db, userId: string, exerciseId: string): Promise<void> {
  await db
    .delete(favouriteExercises)
    .where(
      and(eq(favouriteExercises.userId, userId), eq(favouriteExercises.exerciseId, exerciseId)),
    );
}
