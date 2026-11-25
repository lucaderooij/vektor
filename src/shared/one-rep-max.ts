/** "No more than 10 repetitions should be used" (Reynolds et al. 2006, JSCR 20(3):584–592). */
export const ESTIMATE_MAX_REPS = 10;

/**
 * The estimated one-repetition maximum: weight ÷ (1.0278 − 0.0278 × reps), by Brzycki (1993),
 * JOPERD 64(1):88–90, for reps to fatigue. Null for a set it can't be estimated from.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > ESTIMATE_MAX_REPS) return null;
  // Exactly, without a rounding error.
  return reps === 1 ? weightKg : weightKg / (1.0278 - 0.0278 * reps);
}
