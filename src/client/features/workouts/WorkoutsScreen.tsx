import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { exercisesQuery } from '../exercises/api.ts';
import { routinesQuery } from '../routines/api.ts';
import { lastTimesQuery, useActiveWorkout, useStartWorkout } from './api.ts';
import { displayLocale } from './format.ts';
import { HistoryList } from './HistoryList.tsx';

export function WorkoutsScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const active = useActiveWorkout();
  const start = useStartWorkout();
  // The start page loads the exercise list and last times too, so a workout started without a
  // connection can still add exercises and show them; and the routines, to plan without one.
  useQuery(exercisesQuery);
  useQuery(lastTimesQuery);
  useQuery(routinesQuery);

  const goToWorkout = () => navigate({ to: '/workout' });
  const inProgress = active.data ?? null;

  return (
    <>
      <ScreenHeader title={t('workouts.title')} />
      <section className="flex flex-col gap-2 px-5 pb-6">
        {inProgress ? (
          <>
            <Button variant="primary" block onClick={() => void goToWorkout()}>
              {t('workouts.resume')}
            </Button>
            <p className="text-[13px] text-mute">
              {t('workouts.inProgressSince', {
                time: new Date(inProgress.startedAt).toLocaleTimeString(
                  displayLocale(i18n.language),
                  {
                    hour: '2-digit',
                    minute: '2-digit',
                  },
                ),
              })}
            </p>
          </>
        ) : (
          <Button
            variant="primary"
            block
            disabled={active.isPending || start.isPending}
            onClick={() => {
              start.mutate(undefined, { onSuccess: () => void goToWorkout() });
            }}
          >
            {t('workouts.start')}
          </Button>
        )}
        {start.isError && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(start.error))}
          </p>
        )}
      </section>
      <HistoryList />
    </>
  );
}
