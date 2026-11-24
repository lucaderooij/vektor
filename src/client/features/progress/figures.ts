import type { TFunction } from 'i18next';
import type { Figure } from '../../components/FigureRow.tsx';
import { grouped } from '../workouts/format.ts';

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
