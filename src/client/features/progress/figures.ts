import type { TFunction } from 'i18next';
import type { Figure } from '../../components/FigureRow.tsx';
import type { TotalsPeriod } from '../../../shared/settings.ts';
import { grouped } from '../workouts/format.ts';
import { monthText } from './totals.ts';

/** "45 min" or "12 h 20 min". */
export function timeFigures(total: number, t: TFunction): Figure[] {
  const minutes = { value: String(total % 60), after: t('units.min') };
  return total < 60
    ? [minutes]
    : [{ value: grouped(Math.floor(total / 60)), after: t('units.h') }, minutes];
}

/** "45 min" or, in whole hours, "12 h". */
export function hoursFigure(total: number, t: TFunction): Figure {
  return total < 60
    ? { value: String(total), after: t('units.min') }
    : { value: grouped(Math.floor(total / 60)), after: t('units.h') };
}

/** Figures as whole numbers, without the spaces between their thousands. */
export const spokenFigures = (figures: Figure[] | null) =>
  figures === null
    ? '–'
    : figures
        .map(({ value, after }) => [value.replaceAll(' ', ''), after].join(' ').trim())
        .join(' ');

/** A period by name: "All time", "2026", "November 2026", "Last 30 days". */
export function periodName(
  period: TotalsPeriod,
  today: string,
  t: TFunction,
  language: string,
): string {
  switch (period) {
    case 'all':
      return t('progress.all');
    case 'year':
      return today.slice(0, 4);
    case 'month':
      return monthText(today, language);
    case 'days30':
      return t('progress.days30');
  }
}
