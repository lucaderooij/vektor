import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutRow } from '../../../shared/workouts.ts';
import { Button } from '../../components/Button.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatVolume, workoutDate, workoutDuration, workoutSummaryText } from './format.ts';
import type { Sort } from './history.ts';

function HistoryRow({ workout, sort }: { workout: WorkoutRow; sort: Sort }) {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  // What it is sorted by, when that isn't the date.
  const figure =
    sort === 'longest'
      ? workoutDuration(workout.startedAt, workout.endedAt, t)
      : sort === 'volume'
        ? `${formatVolume(workout.volumeKg, weightUnit)} ${t(`units.${weightUnit}`)}`
        : null;
  return (
    <li className="border-t border-line">
      <Link
        to="/workouts/$workoutId"
        params={{ workoutId: workout.id }}
        state={{ openedFrom: 'history' }}
        className="flex min-h-[58px] items-center gap-3.5 px-5 hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium text-ink">
            {workoutDate(workout.startedAt, workout.timezone, i18n.language)}
            {workout.routineName !== null && (
              <span className="font-normal text-mute"> · {workout.routineName}</span>
            )}
          </span>{' '}
          <span className="truncate text-[13px] text-mute">
            {workoutSummaryText(workout, t, i18n.language, sort !== 'longest')}
          </span>
        </span>
        {figure !== null && (
          <>
            {' '}
            <span className="flex-none text-[15px] whitespace-nowrap text-ink">{figure}</span>
          </>
        )}
        <ChevronRight
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="flex-none text-mute"
        />
      </Link>
    </li>
  );
}

interface HistoryListProps {
  workouts: WorkoutRow[];
  sort: Sort;
  /** How many are shown. */
  shown: number;
  onShowMore: () => void;
}

/** Workouts in the order given, as far as shown; "Show more" adds to them in place. */
export function HistoryList({ workouts, sort, shown, onShowMore }: HistoryListProps) {
  const { t } = useTranslation();
  const list = useRef<HTMLUListElement>(null);
  // The first row that "Show more" adds: reading goes on there, also when the button is gone.
  const continueAt = useRef<number | null>(null);
  useEffect(() => {
    const index = continueAt.current;
    if (index === null || index >= shown) return;
    continueAt.current = null;
    list.current?.querySelectorAll('a')[index]?.focus({ preventScroll: true });
  }, [shown]);

  return (
    <>
      <ul ref={list} className="border-b border-line">
        {workouts.slice(0, shown).map((workout) => (
          <HistoryRow key={workout.id} workout={workout} sort={sort} />
        ))}
      </ul>
      {shown < workouts.length && (
        <div className="px-5 pt-4">
          <Button
            variant="ghost"
            onClick={() => {
              continueAt.current = shown;
              onShowMore();
            }}
          >
            {t('history.showMore')}
          </Button>
        </div>
      )}
    </>
  );
}
