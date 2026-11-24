import type { TFunction } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FigureRow, type Figure } from '../../components/FigureRow.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useToday } from '../routines/useToday.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { useWorkoutTotals } from '../workouts/api.ts';
import { formatVolume, grouped } from '../workouts/format.ts';
import { VolumeNote } from '../workouts/VolumeNote.tsx';
import { dateText, firstDay, monthText, totalsIn, type Period } from './totals.ts';

const PERIODS: Period[] = ['all', 'year', 'month'];

/** "45 min" or "12 h 20 min". */
function timeFigures(total: number, t: TFunction): Figure[] {
  const minutes = { value: String(total % 60), after: t('units.min') };
  return total < 60
    ? [minutes]
    : [{ value: grouped(Math.floor(total / 60)), after: t('units.h') }, minutes];
}

function Row({ title, figures }: { title: string; figures: Figure[] | null }) {
  // Spoken as whole numbers, without the spaces between their thousands.
  const spoken = (figures ?? [{ value: '–' }])
    .map(({ value, after }: Figure) => [value.replaceAll('\u00a0', ''), after].join(' ').trim())
    .join(' ');
  return <FigureRow title={title} figures={figures} spoken={spoken} />;
}

/** How much was trained: time, workouts and volume, in the period chosen. */
export function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const today = useToday();
  const { data: workouts, isError } = useWorkoutTotals();
  const [period, setPeriod] = useState<Period>('all');

  const totals = useMemo(
    () => (workouts === undefined ? null : totalsIn(period, today, workouts)),
    [period, today, workouts],
  );
  const first = useMemo(() => firstDay(workouts ?? []), [workouts]);

  if (workouts?.length === 0) {
    return (
      <>
        <ScreenHeader title={t('progress.title')} />
        <EmptyState title={t('progress.emptyTitle')} body={t('progress.emptyBody')} />
      </>
    );
  }

  const covers: Record<Period, string> = {
    all:
      first === null
        ? t('progress.all')
        : t('progress.since', { date: dateText(first, i18n.language) }),
    year: today.slice(0, 4),
    month: monthText(today, i18n.language),
  };

  return (
    <>
      <ScreenHeader title={t('progress.title')} />
      <Segmented
        legend={t('progress.totals')}
        name="period"
        value={period}
        options={PERIODS.map((value) => ({ value, label: t(`progress.${value}`) }))}
        onChange={setPeriod}
      />
      <section aria-labelledby="period-title">
        <h2 id="period-title" className="label px-5 pb-3">
          {covers[period]}
        </h2>
        {isError ? (
          <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
            {t('progress.loadFailed')}
          </p>
        ) : (
          <ul className="border-b border-line">
            <Row title={t('progress.time')} figures={totals && timeFigures(totals.minutes, t)} />
            <Row
              title={t('progress.workouts')}
              figures={totals && [{ value: grouped(totals.workouts) }]}
            />
            <Row
              title={t('progress.volume')}
              figures={
                totals && [
                  {
                    value: formatVolume(totals.volumeKg, weightUnit),
                    after: t(`units.${weightUnit}`),
                  },
                ]
              }
            />
          </ul>
        )}
      </section>
      <VolumeNote />
    </>
  );
}
