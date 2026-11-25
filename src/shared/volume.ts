/** Volume load: repetitions × external load (McBride et al. 2009). Bodyweight alone adds 0. */
export function volumeLoad(sets: { weightKg: number; reps: number }[]): number {
  return sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
}
