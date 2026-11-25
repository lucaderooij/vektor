import type { TFunction } from 'i18next';
import { fromKg, type WeightUnit } from '../../../shared/units.ts';
import { formatNumber } from '../../components/stepper-math.ts';
import { formatReps, formatWeight, shortDate } from '../workouts/format.ts';
import { weightOptions } from '../workouts/steppers.ts';
import type { ExerciseRecords, RecordSet } from './records.ts';

/** What a record row shows of one: a value and, small after it, the rest. */
interface Figure {
  value: string;
  after: string;
}

/** "100 kg × 5", or "15 reps" with bodyweight alone. */
export function setFigure(set: RecordSet, unit: WeightUnit, t: TFunction): Figure {
  return set.weightKg === 0
    ? { value: formatReps(set.reps), after: t('records.reps', { count: set.reps }) }
    : {
        value: formatWeight(set.weightKg, unit),
        after: `${t(`units.${unit}`)} × ${formatReps(set.reps)}`,
      };
}

/** An estimate to one decimal; after one rep it is what was lifted, exactly. */
export function estimateFigure(
  record: NonNullable<ExerciseRecords['oneRepMax']>,
  unit: WeightUnit,
  t: TFunction,
): Figure {
  const value =
    record.reps === 1
      ? formatWeight(record.estimateKg, unit)
      : formatNumber(fromKg(record.estimateKg, unit), { ...weightOptions(unit), decimals: 1 });
  return { value, after: t(`units.${unit}`) };
}

/** A figure in words. */
export const spoken = (figure: Figure | null): string =>
  figure === null ? '–' : `${figure.value} ${figure.after}`;

/** The date of the workout a record was set in, e.g. "22 Nov". */
export const recordDate = (record: RecordSet, language: string, now?: Date): string =>
  shortDate(record.startedAt, record.timezone, language, now);
