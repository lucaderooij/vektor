import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { EmptyState, ScreenHeader } from '../shell/AppShell.tsx';

export const Route = createFileRoute('/workouts')({
  component: WorkoutsScreen,
});

// Starting a workout and the history list arrive in steps 6 and 7.
function WorkoutsScreen() {
  const { t } = useTranslation();
  return (
    <>
      <ScreenHeader title={t('workouts.title')} />
      <EmptyState title={t('workouts.emptyTitle')} body={t('workouts.emptyBody')} />
    </>
  );
}
