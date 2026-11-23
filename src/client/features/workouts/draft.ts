import type { LastTime, SetInput } from '../../../shared/workouts.ts';

// Nothing to go by: bodyweight, a common rep target, effort not recorded.
const EMPTY_HANDED: SetInput = { weightKg: 0, reps: 8, rir: null };

/**
 * The values the next set starts with: those of the previous set in this workout, else of last
 * time's first set.
 */
export function startingDraft(sets: SetInput[], lastTime: LastTime | null): SetInput {
  const { weightKg, reps, rir } = sets.at(-1) ?? lastTime?.sets[0] ?? EMPTY_HANDED;
  return { weightKg, reps, rir };
}
