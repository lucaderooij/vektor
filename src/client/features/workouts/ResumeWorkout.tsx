import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { WorkoutDetail } from '../../../shared/workouts.ts';
import { Button } from '../../components/Button.tsx';
import { displayLocale } from './format.ts';

/** The primary action while a workout is in progress (there is one at a time). */
export function ResumeWorkout({ workout }: { workout: WorkoutDetail }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      <Button variant="primary" block onClick={() => void navigate({ to: '/workout' })}>
        {t('workouts.resume')}
      </Button>
      <p className="text-[13px] text-mute">
        {t('workouts.inProgressSince', {
          time: new Date(workout.startedAt).toLocaleTimeString(displayLocale(i18n.language), {
            hour: '2-digit',
            minute: '2-digit',
          }),
        })}
      </p>
    </>
  );
}
