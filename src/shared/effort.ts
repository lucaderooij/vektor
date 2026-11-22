/**
 * Effort on the RIR-based RPE scale: RPE 10 = 0 reps in reserve, RPE 9 = 1, ... so
 * RIR = 10 − RPE. Source: Zourdos et al. (2016), J Strength Cond Res 30(1):267–275.
 * Stored as RPE; shown as RIR in v1. null means "not recorded".
 */
export function rirToRpe(rir: number | null): number | null {
  return rir === null ? null : 10 - rir;
}

export function rpeToRir(rpe: number | null): number | null {
  return rpe === null ? null : 10 - rpe;
}
