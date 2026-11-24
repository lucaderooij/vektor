import { useTranslation } from 'react-i18next';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatVolume } from '../workouts/format.ts';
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

interface RowProps {
  title: string;
  done: string;
  /** What stands after it, e.g. "/ 3". */
  rest: string;
  /** The same in words. */
  spoken: string;
  bar: { done: number; total: number; parts: number } | null;
}

function Row({ title, done, rest, spoken, bar }: RowProps) {
  return (
    <li className="border-t border-line px-5 py-3.5">
      <span className="flex items-baseline justify-between gap-3.5">
        <span className="text-base font-medium text-ink">{title}</span>
        <span className="sr-only">: {spoken}</span>
        <span aria-hidden="true" className="text-right text-[13px] text-mute">
          <span className="text-[21px] leading-none font-light tracking-[-0.03em] text-ink">
            {done}
          </span>
          {rest !== '' && ` ${rest}`}
        </span>
      </span>
      {bar !== null && bar.total > 0 && <Bar {...bar} />}
    </li>
  );
}

const UNKNOWN = { done: '–', rest: '', spoken: '–', bar: null };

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
      done: String(done),
      rest: planned > 0 ? `/ ${String(planned)}` : '',
      spoken:
        planned > 0
          ? t('home.workoutsOf', { done, count: planned })
          : t('home.workoutsValue', { count: done }),
      bar: { done, total: planned, parts: planned },
    };
  }

  function volumeRow({ done, planned }: { done: number; planned: number }) {
    const text = (kg: number) => formatVolume(kg, weightUnit);
    // Spoken as one number, without the spaces between its thousands.
    const plain = (kg: number) => text(kg).replaceAll('\u00a0', '');
    return {
      done: text(done),
      // With only weights that aren't known, "/ 0" would say that nothing is planned.
      rest: planned > 0 ? `/ ${text(planned)} ${unit}` : unit,
      spoken:
        planned > 0
          ? t('home.volumeOf', { done: plain(done), planned: plain(planned), unit })
          : t('home.volumeValue', { done: plain(done), unit }),
      bar: { done, total: planned, parts: 1 },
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
          <Row title={t('home.workouts')} {...(week ? workoutsRow(week.workouts) : UNKNOWN)} />
          <Row title={t('home.volume')} {...(week ? volumeRow(week.volumeKg) : UNKNOWN)} />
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

/** What volume is, with its source. */
export function VolumeNote() {
  const { t } = useTranslation();
  return (
    <p className="px-5 pt-8 text-[13px] text-mute">
      {t('home.volumeNote')} <span className="text-faint">{t('home.volumeSource')}</span>
    </p>
  );
}
