import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { exercisesQuery } from '../exercises/api.ts';
import { lastTimesQuery } from './api.ts';
import { HistoryList } from './HistoryList.tsx';
import { StartOrResume } from './StartOrResume.tsx';

export function WorkoutsScreen() {
  const { t } = useTranslation();
  // The start page loads the exercise list and last times too (and the routines, to start from),
  // so a workout started without a connection can still add exercises and show them.
  useQuery(exercisesQuery);
  useQuery(lastTimesQuery);

  return (
    <>
      <ScreenHeader title={t('workouts.title')} />
      <StartOrResume />
      <HistoryList />
    </>
  );
}
