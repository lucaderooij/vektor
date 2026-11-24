import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { WorkoutSummary } from '../../../shared/workouts.ts';
import { Button } from '../../components/Button.tsx';
import { useWorkoutHistory } from './api.ts';
import { workoutDate, workoutDuration, workoutTime } from './format.ts';

function HistoryRow({ workout }: { workout: WorkoutSummary }) {
  const { t, i18n } = useTranslation();
  const summary = [
    workoutTime(workout.startedAt, workout.timezone, i18n.language),
    t('history.exercises', { count: workout.exerciseCount }),
    t('history.sets', { count: workout.setCount }),
    workoutDuration(workout.startedAt, workout.endedAt, t),
  ].join(' · ');
  return (
    <li className="border-t border-line">
      <Link
        to="/workouts/$workoutId"
        params={{ workoutId: workout.id }}
        className="flex min-h-[58px] items-center gap-3.5 px-5 hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium text-ink">
            {workoutDate(workout.startedAt, workout.timezone, i18n.language)}
            {workout.routineName != null && (
              <span className="font-normal text-mute"> · {workout.routineName}</span>
            )}
          </span>
          <span className="truncate text-[13px] text-mute">{summary}</span>
        </span>
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-mute" />
      </Link>
    </li>
  );
}

/** Completed workouts, newest first, with "Show older workouts" for the next page. */
export function HistoryList() {
  const { t } = useTranslation();
  const history = useWorkoutHistory();
  const workouts = history.workouts ?? [];

  return (
    <section aria-labelledby="history-title" className="pt-2">
      <h2 id="history-title" className="label px-5 pb-3">
        {t('history.title')}
      </h2>
      {history.isError && (
        <p className="border-t border-line px-5 py-6 text-mute">{t('history.loadFailed')}</p>
      )}
      {history.workouts !== undefined && workouts.length === 0 && (
        <p className="max-w-[42ch] border-t border-line px-5 py-6 text-[15px] text-mute">
          {t('history.empty')}
        </p>
      )}
      {workouts.length > 0 && (
        <ul className="border-b border-line">
          {workouts.map((workout) => (
            <HistoryRow key={workout.id} workout={workout} />
          ))}
        </ul>
      )}
      {history.hasNextPage && (
        <div className="px-5 pt-4">
          <Button
            variant="ghost"
            disabled={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}
          >
            {t('history.loadMore')}
          </Button>
        </div>
      )}
    </section>
  );
}
