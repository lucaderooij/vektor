import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MAX_FAVOURITES, type Exercise } from '../../../shared/exercises.ts';
import { useExercises } from '../exercises/api.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { useRecords } from './api.ts';
import { recordDate, setFigure, spoken } from './format.ts';
import { RecordFigure } from './RecordFigure.tsx';

// One row, however many there are (the owner, 2026-11-25).
const COLUMNS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'];

/** The favourites' records on Progress beside each other, by name; opens everything's. */
export function FavouriteRecords() {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const { data: exercises } = useExercises();
  const { data: records } = useRecords();

  const title = t('records.title');
  const choose = t('records.choose', { max: MAX_FAVOURITES });
  const rows = exercises
    ?.filter((exercise) => exercise.favourite)
    // More only while a choice of two devices isn't settled yet.
    .slice(0, MAX_FAVOURITES)
    .map(({ id, name }: Exercise) => {
      const its = records?.get(id);
      const record = its?.heaviest ?? its?.bodyweight ?? null;
      return {
        id,
        name,
        figure: record && setFigure(record, weightUnit, t),
        date: record && recordDate(record, i18n.language),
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
          <ul
            aria-hidden="true"
            className={`grid gap-4 pt-3.5 text-center ${COLUMNS[rows.length] ?? ''}`}
          >
            {rows.map(({ id, name, figure, date }) => (
              <li key={id} className="min-w-0">
                <RecordFigure figure={figure} />
                {/* Room for the ellipsis: Chrome draws it past the end of a centred line. */}
                <div className="mt-1.5 line-clamp-2 px-1 text-[13px] wrap-anywhere text-ink">
                  {name}
                </div>
                {date !== null && <div className="text-[13px] text-mute">{date}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
