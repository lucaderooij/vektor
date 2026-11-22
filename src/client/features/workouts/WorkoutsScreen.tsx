import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { errorCode, errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { useConnection } from '../../pwa/useConnection.ts';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { activeWorkoutQuery, useStartWorkout } from './api.ts';
import { displayLocale } from './format.ts';
import { HistoryList } from './HistoryList.tsx';

export function WorkoutsScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const active = useQuery(activeWorkoutQuery);
  const start = useStartWorkout();
  const canSave = useConnection() === 'ok';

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
            disabled={!canSave || active.isPending || start.isPending}
            onClick={() => {
              start.mutate(undefined, {
                onSuccess: () => void goToWorkout(),
                // Started elsewhere in the meantime: resume that one.
                onError: (error) => {
                  if (errorCode(error) === 'workout_in_progress') void goToWorkout();
                },
              });
            }}
          >
            {t('workouts.start')}
          </Button>
        )}
        {start.isError && errorCode(start.error) !== 'workout_in_progress' && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(start.error))}
          </p>
        )}
      </section>
      <HistoryList />
    </>
  );
}
