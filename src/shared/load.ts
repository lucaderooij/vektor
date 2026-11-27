import { z } from 'zod';
import type { BodyEntry } from './body.ts';

/*
 * An exercise's load (Future 11b-1): Weights, or Bodyweight with the user's share of it. The share is
 * the user's own, saved per user and exercise apart from the exercise (the knowledge base will make
 * exercises the same for everyone). Load of a set = share × the workout's weigh-in + added weight.
 */

/** The rows of the cited tables the user can pick a starting share from. */
export const STUDY_ROWS = [
  'pushUp',
  'pushUpFeet30',
  'pushUpFeet60',
  'pushUpHands30',
  'pushUpHands60',
  'pushUpKnees',
  'pullUp',
] as const;

export const studyRowSchema = z.enum(STUDY_ROWS);

export type StudyRowId = z.infer<typeof studyRowSchema>;

/**
 * Push-ups: peak force on the hands as a share of body mass (Wurm et al. 2010, Table 1; boxes of 30.48
 * and 60.96 cm). Pull-ups lift the whole body: load = body mass + added (Sánchez-Moreno et al. 2017).
 * Chin-ups and dips have none: no full paper confirmed one.
 */
export const STUDY_SHARES: Record<StudyRowId, { pct: number; citation: string }> = {
  pushUp: { pct: 64, citation: 'wurm-2010' },
  pushUpFeet30: { pct: 70, citation: 'wurm-2010' },
  pushUpFeet60: { pct: 74, citation: 'wurm-2010' },
  pushUpHands30: { pct: 55, citation: 'wurm-2010' },
  pushUpHands60: { pct: 41, citation: 'wurm-2010' },
  pushUpKnees: { pct: 49, citation: 'wurm-2010' },
  pullUp: { pct: 100, citation: 'sanchez-moreno-2017' },
};

const PUSH_UP_ROWS = new Set<StudyRowId>([
  'pushUp',
  'pushUpFeet30',
  'pushUpFeet60',
  'pushUpHands30',
  'pushUpHands60',
  'pushUpKnees',
]);

export const SHARE_ORIGINS = ['study', 'calculated', 'measured', 'typed'] as const;

export const shareOriginSchema = z.enum(SHARE_ORIGINS);

export type ShareOrigin = z.infer<typeof shareOriginSchema>;

export const exerciseLoadSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('weights') }).strict(),
  z
    .object({
      kind: z.literal('bodyweight'),
      sharePct: z.int().min(1).max(100),
      origin: shareOriginSchema,
      /** The study row it is (or was calculated) for; null when none was picked. */
      studyRow: studyRowSchema.nullable(),
    })
    .strict(),
]);

export type ExerciseLoad = z.infer<typeof exerciseLoadSchema>;
export type BodyweightLoad = Extract<ExerciseLoad, { kind: 'bodyweight' }>;

export const WEIGHTS: ExerciseLoad = { kind: 'weights' };

/** An exercise's load; one from before 11b-1 has none and is Weights. */
export function loadOf(exercise: { load?: ExerciseLoad | undefined }): ExerciseLoad {
  return exercise.load ?? WEIGHTS;
}

/** A workout uses the weigh-in closest to its day, at most this many days before or after it. */
export const MAX_WEIGH_IN_DAYS = 30;

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/** The weigh-in closest to `day` (YYYY-MM-DD) within 30 days; on a tie the earlier one. */
export function weighInFor(entries: BodyEntry[], day: string): BodyEntry | null {
  const target = dayNumber(day);
  let best: BodyEntry | null = null;
  let bestDistance = Infinity;
  for (const entry of entries) {
    if (entry.kind !== 'weight') continue;
    const distance = Math.abs(dayNumber(entry.measuredOn) - target);
    if (distance > MAX_WEIGH_IN_DAYS) continue;
    if (
      distance < bestDistance ||
      (distance === bestDistance && best !== null && entry.measuredOn < best.measuredOn)
    ) {
      best = entry;
      bestDistance = distance;
    }
  }
  return best;
}

const clampShare = (pct: number) => Math.min(100, Math.max(1, Math.round(pct)));

/** A push-up variant's share from a measured regular one, scaled by the study; none for others. */
export function calculatedShare(regularPct: number, row: StudyRowId): number | null {
  if (!PUSH_UP_ROWS.has(row)) return null;
  return clampShare((regularPct * STUDY_SHARES[row].pct) / STUDY_SHARES.pushUp.pct);
}

/** The scale's reading as a whole percentage of the weigh-in; null above the weigh-in or under 1 %. */
export function measuredShare(readingKg: number, weighInKg: number): number | null {
  if (readingKg > weighInKg) return null;
  const pct = Math.round((readingKg / weighInKg) * 100);
  return pct >= 1 ? pct : null;
}

/** What a set moved: the added weight, plus the share of the weigh-in for Bodyweight; null unknown. */
export function setLoadKg(
  load: ExerciseLoad,
  addedKg: number,
  weighInKg: number | null,
): number | null {
  if (load.kind === 'weights') return addedKg;
  if (weighInKg === null) return null;
  return (load.sharePct / 100) * weighInKg + addedKg;
}

/** The share measured for the regular push-up, which "calculated" scales; null when none is. */
export function regularPushUpShare(loads: Iterable<ExerciseLoad>): number | null {
  for (const load of loads) {
    if (load.kind === 'bodyweight' && load.studyRow === 'pushUp' && load.origin === 'measured') {
      return load.sharePct;
    }
  }
  return null;
}
