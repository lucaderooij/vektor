import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { EmptyState, ScreenHeader } from '../shell/AppShell.tsx';

export const Route = createFileRoute('/exercises')({
  component: ExercisesScreen,
});

// Adding, renaming and deleting exercises arrives in step 5.
function ExercisesScreen() {
  const { t } = useTranslation();
  return (
    <>
      <ScreenHeader title={t('exercises.title')} />
      <EmptyState title={t('exercises.emptyTitle')} body={t('exercises.emptyBody')} />
    </>
  );
}
