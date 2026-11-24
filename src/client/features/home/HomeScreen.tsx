import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { useRoutines } from '../routines/api.ts';
import { useToday } from '../routines/useToday.ts';
import { useLastTimes, useRecentWorkouts } from '../workouts/api.ts';
import { workoutDate } from '../workouts/format.ts';
import { useEndedGuard } from '../workouts/origin.ts';
import { useOfflineData } from '../workouts/useOfflineData.ts';
import { useStart } from '../workouts/useStart.ts';
import { VolumeNote } from '../workouts/VolumeNote.tsx';
import { QuickStart } from './QuickStart.tsx';
import { Today } from './Today.tsx';
import { homeWeek, totals } from './week.ts';
import { WeekDays } from './WeekDays.tsx';
import { WeekTotals } from './WeekTotals.tsx';

/** The start screen: this week, today, and starting a workout. */
export function HomeScreen() {
  const { t, i18n } = useTranslation();
  useOfflineData();
  useEndedGuard();
  const today = useToday();
  const { data: routines, ...routinesQuery } = useRoutines();
  const { data: workouts, ...workoutsQuery } = useRecentWorkouts();
  const lastTimes = useLastTimes();

  const starting = useStart();
  // A tap before they are there would start a done session again, or skip the question.
  const loading = routinesQuery.isLoading || workoutsQuery.isLoading;
  const start = { ...starting, busy: starting.busy || loading };

  const days = useMemo(
    () => homeWeek(today, routines ?? [], workouts ?? []),
    [today, routines, workouts],
  );
  const week = useMemo(() => totals(days, lastTimes ?? []), [days, lastTimes]);
  const current = days.find((day) => day.date === today);
  const known = routines !== undefined && workouts !== undefined;

  return (
    <>
      <ScreenHeader
        title={t('home.title')}
        meta={workoutDate(`${today}T12:00:00Z`, 'UTC', i18n.language)}
      />
      <WeekDays days={days} today={today} />
      {current && <Today day={current} routines={routines ?? []} known={known} start={start} />}
      <WeekTotals
        totals={known && lastTimes !== undefined ? week : null}
        failed={routinesQuery.isError || workoutsQuery.isError}
      />
      {current && <QuickStart day={current} routines={routines ?? []} start={start} />}
      <VolumeNote />
    </>
  );
}
