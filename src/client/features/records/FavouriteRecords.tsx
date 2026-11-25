import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MAX_FAVOURITES, type Exercise } from '../../../shared/exercises.ts';
import { useExercises } from '../exercises/api.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { useRecords } from './api.ts';
import { recordDate, setFigure, spoken } from './format.ts';
import { RecordFigure } from './RecordFigure.tsx';

/** The favourites' records on Progress, by name; opens everything's. */
export function FavouriteRecords() {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const { data: exercises } = useExercises();
  const { data: records } = useRecords();

  const title = t('records.title');
  const choose = t('records.choose', { max: MAX_FAVOURITES });
  const rows = exercises
    ?.filter((exercise) => exercise.favourite)
    .map(({ id, name }: Exercise) => {
      const its = records?.get(id);
      const record = its?.heaviest ?? its?.bodyweight ?? null;
      const date = record && recordDate(record, i18n.language);
      return {
        id,
        name,
        figure: record && setFigure(record, weightUnit, t),
        date:
          date !== null && record?.weightKg === 0 ? t('records.dateBodyweight', { date }) : date,
      };
    });
  const text =
    rows?.length === 0
      ? [choose]
      : (rows ?? []).map(
          ({ name, figure, date }) =>
            `${name}: ${[spoken(figure), ...(date === null ? [] : [date])].join(', ')}.`,
        );

  return (
    <section aria-labelledby="records-title" className="relative border-b border-line">
      <Link to="/records" className="absolute inset-0 hover:bg-raised">
        <span className="sr-only">{[title, ...text].join(' ')}</span>
      </Link>
      <div className="pointer-events-none relative px-5 pt-4 pb-5">
        <div className="flex items-center justify-between gap-3.5">
          <h2 id="records-title" className="label">
            {title}
          </h2>
          <ChevronRight
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-mute"
          />
        </div>
        {rows?.length === 0 && (
          <p aria-hidden="true" className="pt-2 text-[15px] text-mute">
            {choose}
          </p>
        )}
        {rows !== undefined && rows.length > 0 && (
          <ul aria-hidden="true" className="flex flex-col gap-3.5 pt-3.5">
            {rows.map(({ id, name, figure, date }) => (
              <li key={id} className="flex items-baseline justify-between gap-3.5">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-medium text-ink">{name}</span>
                  {date !== null && <span className="text-[13px] text-mute">{date}</span>}
                </span>
                <span className="flex-none">
                  <RecordFigure figure={figure} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
