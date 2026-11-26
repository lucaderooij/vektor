import type { TFunction } from 'i18next';
import { fromKg, type WeightUnit } from '../../../shared/units.ts';
import {
  formatReps,
  formatShortVolume,
  formatVolume,
  formatWeight,
  grouped,
  shortDate,
} from '../workouts/format.ts';
import { STRONGER_STEPS, latest, type Badge } from './badges.ts';

/** "Workouts", or "Stronger: Bench press". */
export function badgeName(badge: Badge, t: TFunction, names: Map<string, string>): string {
  return badge.kind === 'stronger'
    ? t('badges.stronger', { name: names.get(badge.exerciseId ?? '') ?? '' })
    : t(`badges.${badge.kind}`);
}

/** A weight, rounded up to 0.01 in the unit shown, as weights are: what is shown is enough. */
const neededWeight = (kg: number, unit: WeightUnit) =>
  String(Math.ceil(Math.round(fromKg(kg, unit) * 1e6) / 1e4) / 100);

/** What a tier is: "25 workouts", "10 000 kg", "10 h", "5 records" or "+10%". */
export function tierLabel(badge: Badge, index: number, unit: WeightUnit, t: TFunction): string {
  const tier = badge.tiers[index] ?? 0;
  switch (badge.kind) {
    case 'workouts':
      return t('badges.workoutCount', { count: tier, amount: grouped(tier) });
    case 'volume':
      return `${formatShortVolume(tier, unit)} ${t(`units.${unit}`)}`;
    case 'time':
      return `${grouped(tier / 60)} ${t('units.h')}`;
    case 'beaten':
      return t('badges.beatenCount', { count: tier, amount: grouped(tier) });
    case 'stronger':
      return `+${String(Math.round((STRONGER_STEPS[index] ?? 0) * 100))}%`;
  }
}

/** The highest tier reached, "25 workouts", and its date, "22 Nov"; null: none. */
export function reachedParts(
  badge: Badge,
  unit: WeightUnit,
  t: TFunction,
  language: string,
  now?: Date,
): { tier: string; date: string } | null {
  const at = latest(badge);
  if (at === null) return null;
  return {
    tier: tierLabel(badge, badge.reached.lastIndexOf(at), unit, t),
    date: shortDate(at.startedAt, at.timezone, language, now),
  };
}

/** The same in one: "25 workouts · 22 Nov". */
export function reachedText(
  badge: Badge,
  unit: WeightUnit,
  t: TFunction,
  language: string,
  now?: Date,
): string | null {
  const parts = reachedParts(badge, unit, t, language, now);
  return parts && t('badges.reachedOn', parts);
}

/** The first tier not reached; undefined: all are. */
const nextTier = (badge: Badge): number | undefined => {
  const index = badge.reached.indexOf(null);
  return index === -1 ? undefined : index;
};

/** How far it is to the next tier, "37 of 50 workouts"; null: all are reached. */
export function progressText(badge: Badge, unit: WeightUnit, t: TFunction): string | null {
  const next = nextTier(badge);
  if (next === undefined) return null;
  const tier = badge.tiers[next] ?? 0;
  const { amount } = badge;
  switch (badge.kind) {
    case 'workouts':
    case 'beaten':
      return t('badges.of', { amount: grouped(amount), tier: tierLabel(badge, next, unit, t) });
    case 'volume':
      return t('badges.of', {
        amount: formatVolume(amount, unit),
        tier: `${formatVolume(tier, unit)} ${t(`units.${unit}`)}`,
      });
    case 'time':
      return t('badges.of', {
        amount: grouped(Math.floor(amount / 60)),
        tier: tierLabel(badge, next, unit, t),
      });
    case 'stronger': {
      const base = badge.base ?? { value: 0, unit: 'kg' };
      return base.unit === 'kg'
        ? t('badges.strongerOf', {
            amount: formatWeight(amount, unit),
            tier: neededWeight(tier, unit),
            base: formatWeight(base.value, unit),
            unit: t(`units.${unit}`),
          })
        : t('badges.strongerOf', {
            amount: formatReps(amount),
            tier: formatReps(tier),
            base: formatReps(base.value),
            unit: t('records.reps', { count: tier }),
          });
    }
  }
}

/** How far it is to the next tier, from 0 (or a Stronger badge's start) to 1. */
export function progressFraction(badge: Badge): number {
  const next = nextTier(badge);
  if (next === undefined) return 1;
  const from = badge.base?.value ?? 0;
  const to = badge.tiers[next] ?? 0;
  return to <= from ? 0 : Math.min(1, Math.max(0, (badge.amount - from) / (to - from)));
}
