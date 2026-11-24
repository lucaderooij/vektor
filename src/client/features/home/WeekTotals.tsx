import { useTranslation } from 'react-i18next';
import { FigureRow } from '../../components/FigureRow.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatVolume } from '../workouts/format.ts';
import { VolumeInfo } from '../workouts/VolumeInfo.tsx';
import type { totals } from './week.ts';

/** A thin bar in equal parts, filled as far as it is done; at most full. */
function Bar({ done, total, parts }: { done: number; total: number; parts: number }) {
  const filled = Math.min(1, done / total) * parts;
  return (
    <span aria-hidden="true" className="mt-2.5 flex gap-0.5">
      {Array.from({ length: parts }, (_, n) => (
        <span key={n} className="h-[3px] flex-1 bg-line">
          <span
            className="block h-full bg-orange"
            style={{ width: `${String(100 * Math.min(1, Math.max(0, filled - n)))}%` }}
          />
        </span>
      ))}
    </span>
  );
}

const NOT_KNOWN = { figures: null, spoken: '–' };

interface Props {
  /** Null while not known. */
  totals: ReturnType<typeof totals> | null;
  failed: boolean;
}

/** This week: completed against planned workouts and volume. */
export function WeekTotals({ totals: week, failed }: Props) {
  const { t } = useTranslation();
  const { weightUnit } = useDisplay();
  const unit = t(`units.${weightUnit}`);

  function workoutsRow({ done, planned }: { done: number; planned: number }) {
    return {
      figures: [{ value: String(done), ...(planned > 0 && { after: `/ ${String(planned)}` }) }],
      spoken:
        planned > 0
          ? t('home.workoutsOf', { done, count: planned })
          : t('home.workoutsValue', { count: done }),
      children: planned > 0 && <Bar done={done} total={planned} parts={planned} />,
    };
  }

  function volumeRow({ done, planned }: { done: number; planned: number }) {
    const text = (kg: number) => formatVolume(kg, weightUnit);
    // Spoken as one number, without the spaces between its thousands.
    const plain = (kg: number) => text(kg).replaceAll('\u00a0', '');
    return {
      // With only weights that aren't known, "/ 0" would say that nothing is planned.
      figures: [{ value: text(done), after: planned > 0 ? `/ ${text(planned)} ${unit}` : unit }],
      spoken:
        planned > 0
          ? t('home.volumeOf', { done: plain(done), planned: plain(planned), unit })
          : t('home.volumeValue', { done: plain(done), unit }),
      children: planned > 0 && <Bar done={done} total={planned} parts={1} />,
    };
  }

  return (
    <section aria-labelledby="week-title" className="pb-6">
      <h2 id="week-title" className="label px-5 pb-3">
        {t('home.thisWeek')}
      </h2>
      {failed ? (
        <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
          {t('home.loadFailed')}
        </p>
      ) : (
        <ul className="border-b border-line">
          <FigureRow
            title={t('home.workouts')}
            {...(week ? workoutsRow(week.workouts) : NOT_KNOWN)}
          />
          <FigureRow
            title={t('home.volume')}
            info={<VolumeInfo />}
            {...(week ? volumeRow(week.volumeKg) : NOT_KNOWN)}
          />
        </ul>
      )}
      {week !== null && week.uncounted > 0 && (
        <p className="px-5 pt-3 text-[13px] text-mute">
          {t('home.uncounted', { count: week.uncounted })}
        </p>
      )}
    </section>
  );
}
