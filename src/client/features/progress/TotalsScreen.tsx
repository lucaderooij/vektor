import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TotalsPeriod } from '../../../shared/settings.ts';
import { BackLink } from '../../components/BackLink.tsx';
import { FigureRow, type Figure } from '../../components/FigureRow.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useToday } from '../routines/useToday.ts';
import { useSettings, useUpdateSettings } from '../settings/api.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { useWorkoutRows } from '../workouts/api.ts';
import { formatVolume, grouped } from '../workouts/format.ts';
import {
  dateText,
  firstDay,
  periodName,
  rangeFor,
  rangeProblem,
  rangeText,
  spanOf,
  type DateRange,
} from '../workouts/period.ts';
import { RangeFields } from '../workouts/RangeFields.tsx';
import { VolumeInfo } from '../workouts/VolumeInfo.tsx';
import { spokenFigures, timeFigures } from './figures.ts';
import { totalsIn } from './totals.ts';

type Choice = TotalsPeriod | 'range';

const CHOICES: Choice[] = ['all', 'year', 'month', 'days30', 'range'];

interface RowProps {
  title: string;
  figures: Figure[] | null;
  info?: ReactNode;
}

function Row({ title, figures, info }: RowProps) {
  return <FigureRow title={title} figures={figures} spoken={spokenFigures(figures)} info={info} />;
}

/** The totals exactly, for the period Progress shows or for a range of days, which it never does. */
export function TotalsScreen() {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const today = useToday();
  const { totalsPeriod } = useSettings();
  const update = useUpdateSettings();
  const { data: workouts, isError } = useWorkoutRows();
  // Never saved: gone when the page is left.
  const [range, setRange] = useState<DateRange | null>(null);

  const first = useMemo(() => firstDay(workouts ?? []), [workouts]);
  const valid = range === null || rangeProblem(range) === null;
  const totals = useMemo(
    () =>
      workouts === undefined || !valid
        ? null
        : totalsIn(range ?? spanOf(totalsPeriod, today), workouts),
    [range, valid, totalsPeriod, today, workouts],
  );

  function choose(choice: Choice) {
    if (choice === 'range') {
      setRange(rangeFor(totalsPeriod, today, first));
      return;
    }
    setRange(null);
    if (choice !== totalsPeriod) update.mutate({ totalsPeriod: choice });
  }

  function covers(): string {
    if (range !== null) return valid ? rangeText(range, i18n.language) : t('progress.range');
    if (totalsPeriod === 'all' && first !== null) {
      return t('progress.since', { date: dateText(first, i18n.language) });
    }
    return totalsPeriod === 'days30'
      ? rangeText(rangeFor('days30', today, first), i18n.language)
      : periodName(totalsPeriod, today, t, i18n.language);
  }

  const volume = (kg: number | null): Figure[] | null =>
    kg === null ? null : [{ value: formatVolume(kg, weightUnit), after: t(`units.${weightUnit}`) }];

  return (
    <>
      <BackLink to="/progress" label={t('nav.progress')} />
      <ScreenHeader title={t('progress.totals')} />
      {workouts?.length === 0 ? (
        <EmptyState title={t('progress.emptyTitle')} body={t('progress.emptyBody')} />
      ) : (
        <>
          <Segmented
            legend={t('progress.period')}
            name="period"
            value={range === null ? totalsPeriod : 'range'}
            options={CHOICES.map((value) => ({ value, label: t(`progress.${value}`) }))}
            onChange={choose}
            wrap
          />
          {range !== null && <RangeFields range={range} onChange={setRange} />}
          <section aria-labelledby="period-title">
            <h2 id="period-title" className="label px-5 pb-3">
              {covers()}
            </h2>
            {isError ? (
              <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
                {t('progress.loadFailed')}
              </p>
            ) : (
              <ul className="border-b border-line">
                <Row
                  title={t('progress.time')}
                  figures={totals && timeFigures(totals.minutes, t)}
                />
                <Row
                  title={t('progress.workouts')}
                  figures={totals && [{ value: grouped(totals.workouts) }]}
                />
                <Row
                  title={t('progress.volume')}
                  figures={totals && volume(totals.volumeKg)}
                  info={<VolumeInfo />}
                />
                <Row
                  title={t('progress.averageLong')}
                  figures={totals && volume(totals.averageKg)}
                />
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
