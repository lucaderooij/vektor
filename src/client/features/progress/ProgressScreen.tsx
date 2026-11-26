import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { RecentBadges } from '../badges/RecentBadges.tsx';
import { FavouriteRecords } from '../records/FavouriteRecords.tsx';
import { useToday } from '../routines/useToday.ts';
import { useSettings } from '../settings/api.ts';
import { useWorkoutRows } from '../workouts/api.ts';
import { periodName, spanOf } from '../workouts/period.ts';
import { totalsIn } from './totals.ts';
import { TotalsMetrics } from './TotalsMetrics.tsx';

/**
 * How much was trained in the period chosen on the totals page, the favourites' records and the most
 * recent badges.
 */
export function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const { totalsPeriod } = useSettings();
  const { data: workouts, isError } = useWorkoutRows();

  const totals = useMemo(
    () => (workouts === undefined ? null : totalsIn(spanOf(totalsPeriod, today), workouts)),
    [totalsPeriod, today, workouts],
  );

  if (workouts?.length === 0) {
    return (
      <>
        <ScreenHeader title={t('progress.title')} />
        <EmptyState title={t('progress.emptyTitle')} body={t('progress.emptyBody')} />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title={t('progress.title')} />
      {isError ? (
        <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
          {t('progress.loadFailed')}
        </p>
      ) : (
        <>
          <TotalsMetrics
            period={periodName(totalsPeriod, today, t, i18n.language)}
            totals={totals}
          />
          <FavouriteRecords />
          <RecentBadges />
        </>
      )}
    </>
  );
}
