import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Figure } from '../../components/FigureRow.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatShortVolume, formatVolume, grouped } from '../workouts/format.ts';
import { hoursFigure, spokenFigures } from './figures.ts';
import type { Totals } from './totals.ts';

interface MetricProps {
  title: string;
  /** Null: not known (yet). */
  figure: Figure | null;
  /** Spoken instead, when the figure is shortened. */
  exact?: Figure | null;
}

function Metric({ title, figure, exact = figure }: MetricProps) {
  return (
    <div className="min-w-fit flex-1 whitespace-nowrap">
      <span className="sr-only">
        {title}: {spokenFigures(exact && [exact])}.
      </span>
      <div aria-hidden="true" className="text-[13px] text-mute">
        <span className="text-[21px] leading-none font-light tracking-[-0.03em] text-ink">
          {figure?.value ?? '–'}
        </span>
        {figure?.after !== undefined && ` ${figure.after}`}
      </div>
      <div aria-hidden="true" className="mt-1.5 text-[13px] text-mute">
        {title}
      </div>
    </div>
  );
}

interface Props {
  /** What the totals cover, e.g. "November 2026". */
  period: string;
  /** Null while not known. */
  totals: Totals | null;
}

/** The totals beside each other; opens their page. */
export function TotalsMetrics({ period, totals }: Props) {
  const { t } = useTranslation();
  const { weightUnit } = useDisplay();
  const after = t(`units.${weightUnit}`);
  const exact = (kg: number): Figure => ({ value: formatVolume(kg, weightUnit), after });

  return (
    <section aria-labelledby="totals-title">
      <Link to="/totals" className="block border-y border-line px-5 pt-4 pb-5 hover:bg-raised">
        <div className="flex items-center justify-between gap-3.5 pb-3.5">
          <h2 id="totals-title" className="label">
            {t('progress.totalsOf', { period })}
          </h2>
          <ChevronRight
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-mute"
          />
        </div>
        {/* One row; two and two where the four don't fit. */}
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-auto gap-4">
            <Metric title={t('progress.time')} figure={totals && hoursFigure(totals.minutes, t)} />
            <Metric
              title={t('progress.workouts')}
              figure={totals && { value: grouped(totals.workouts) }}
            />
          </div>
          <div className="flex flex-auto gap-4">
            <Metric
              title={t('progress.volume')}
              figure={totals && { value: formatShortVolume(totals.volumeKg, weightUnit), after }}
              exact={totals && exact(totals.volumeKg)}
            />
            <Metric
              title={t('progress.average')}
              figure={totals?.averageKg == null ? null : exact(totals.averageKg)}
            />
          </div>
        </div>
      </Link>
    </section>
  );
}
