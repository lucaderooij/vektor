import { useTranslation } from 'react-i18next';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { HistoryList } from './HistoryList.tsx';
import { StartOrResume } from './StartOrResume.tsx';
import { useOfflineData } from './useOfflineData.ts';

export function WorkoutsScreen() {
  const { t } = useTranslation();
  useOfflineData();

  return (
    <>
      <ScreenHeader title={t('workouts.title')} />
      <StartOrResume />
      <HistoryList />
    </>
  );
}
