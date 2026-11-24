import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import type { WorkoutDetail } from '../../../shared/workouts.ts';
import { Button } from '../../components/Button.tsx';
import { DoneTick } from '../../components/ListRow.tsx';
import { summarize } from '../../sync/overlay.ts';
import { dayText, routineSize } from '../routines/format.ts';
import { workoutSummaryText } from '../workouts/format.ts';
import type { Start } from '../workouts/useStart.ts';
import { latestOn, nextSession, type Day } from './week.ts';

function RowText({ title, about }: { title: string; about: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-base font-medium text-ink">{title}</span>{' '}
      <span className="truncate text-[13px] text-mute">{about}</span>
    </span>
  );
}

const rowClass = 'flex min-h-[58px] items-center gap-3.5 px-5';

/** A workout completed today; opens it. */
function CompletedRow({ workout }: { workout: WorkoutDetail }) {
  const { t, i18n } = useTranslation();
  return (
    <li className="border-t border-line">
      <Link
        to="/workouts/$workoutId"
        params={{ workoutId: workout.id }}
        state={{ openedFrom: 'home' }}
        className={`${rowClass} hover:bg-raised`}
      >
        <RowText
          title={workout.routine?.name ?? t('home.freeForm')}
          about={workoutSummaryText(summarize(workout), t, i18n.language)}
        />
        <DoneTick label={t('common.done')} />
      </Link>
    </li>
  );
}

/** A session planned for today and not done yet; started in one tap. */
function PlannedRow({ routine, start }: { routine: Routine; start: Start }) {
  const { t } = useTranslation();
  const running = start.inProgress?.routine?.id === routine.id;
  return (
    <li className="border-t border-line">
      <div className={`${rowClass} py-2`}>
        <RowText
          title={routine.name}
          about={running ? t('home.inProgress') : routineSize(routine, t)}
        />
        {start.inProgress === null && (
          <Button
            disabled={start.busy}
            aria-label={t('home.startNamed', { name: routine.name })}
            onClick={() => {
              start.start(routine);
            }}
          >
            {t('home.start')}
          </Button>
        )}
      </div>
    </li>
  );
}

interface Props {
  day: Day;
  routines: Routine[];
  /** What is planned and what was completed are on the device. */
  known: boolean;
  start: Start;
}

/** Today's sessions still to do, the workouts completed last, and the way to all others. */
export function Today({ day, routines, known, start }: Props) {
  const { t, i18n } = useTranslation();
  const planned = day.sessions.filter((session) => session.workout === null);
  const completed = latestOn(day);
  const empty = planned.length + completed.length === 0;
  const next = empty ? nextSession(day.date, routines) : null;

  return (
    <section aria-labelledby="today-title" className="pb-5">
      <h2 id="today-title" className="label px-5 pb-3">
        {t('home.today')}
      </h2>
      {empty ? (
        <div className="flex min-h-[58px] flex-col justify-center border-y border-line px-5 py-3 text-[15px] text-mute">
          {known && (
            <>
              <p>{t('home.nothingPlanned')}</p>
              {next && (
                <p className="wrap-anywhere">
                  {t('home.next', {
                    name: next.routine.name,
                    day: dayText(next.date, day.date, t, i18n.language),
                  })}
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <ul className="border-b border-line">
          {planned.map(({ routine }) => (
            <PlannedRow key={routine.id} routine={routine} start={start} />
          ))}
          {completed.map((workout) => (
            <CompletedRow key={workout.id} workout={workout} />
          ))}
        </ul>
      )}
      <Link
        to="/history"
        className="flex min-h-11 items-center justify-between gap-3.5 px-5 text-[13px] text-mute hover:text-ink"
      >
        {t('home.allHistory')}
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </section>
  );
}
