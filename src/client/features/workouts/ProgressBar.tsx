import { useTranslation } from 'react-i18next';

/** How far a planned workout is: a segment per planned exercise, filling per planned set. */
export function ProgressBar({
  segments,
}: {
  segments: { id: string; done: number; total: number }[];
}) {
  const { t } = useTranslation();
  if (segments.length === 0) return null;
  const done = segments.reduce((sum, s) => sum + s.done, 0);
  const total = segments.reduce((sum, s) => sum + s.total, 0);

  return (
    <div
      role="progressbar"
      aria-label={t('workout.progress')}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={t('workout.progressValue', { done, total })}
      className="flex gap-0.5 px-5 pb-4"
    >
      {segments.map((segment) => (
        <span key={segment.id} className="h-[3px] flex-1 bg-line">
          <span
            className="block h-full bg-orange"
            style={{ width: `${String((100 * segment.done) / segment.total)}%` }}
          />
        </span>
      ))}
    </div>
  );
}
