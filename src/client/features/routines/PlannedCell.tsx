import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { PlannedSet } from '../../../shared/routines.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatReps } from '../workouts/format.ts';
import { useEffortLabel } from '../workouts/useEffortLabel.ts';

/**
 * A planned set: muted in a dashed hairline, so it never looks like one that was done. In a routine
 * a button that edits it; in a workout it only shows what is ahead.
 */
export function PlannedCell({
  set,
  number,
  onEdit,
}: {
  set: Omit<PlannedSet, 'id'>;
  number: number;
  onEdit?: (opener: HTMLElement) => void;
}) {
  const { t } = useTranslation();
  const display = useDisplay();
  const effortLabel = useEffortLabel();
  const small = 'text-xs font-normal tracking-normal whitespace-nowrap';

  const content: ReactNode = (
    <>
      {/* The visible text is the accessible name; hidden separators make it read as
          "Set 1: 80 × 8, RIR 2". */}
      <span className="label">{t('workout.setLabel', { n: number })}</span>
      {!onEdit && <span className="sr-only">{t('workout.plannedMark')}</span>}
      <span className="sr-only">: </span>
      <span className="mt-1 text-[21px] leading-none font-light tracking-[-0.03em]">
        {set.weightKg === null ? (
          <>
            {formatReps(set.reps)}{' '}
            <span className={small}>{t('routines.repsWord', { count: set.reps })}</span>
          </>
        ) : (
          <>
            {display.weight(set.weightKg)} <span className={small}>× {formatReps(set.reps)}</span>
          </>
        )}
      </span>
      {/* Effort left open says nothing. */}
      {set.rir !== null && (
        <>
          <span className="sr-only">, </span>
          <span className="mt-auto pt-0.5 text-[11px]">{effortLabel(set.rir)}</span>
        </>
      )}
    </>
  );
  const shape =
    'flex min-h-[84px] flex-col rounded-sm border border-dashed border-control/70 px-2 py-2 text-left text-mute';

  if (!onEdit) return <div className={shape}>{content}</div>;
  return (
    <button
      type="button"
      onClick={(event) => {
        onEdit(event.currentTarget);
      }}
      className={`${shape} hover:border-control hover:bg-raised`}
    >
      {content}
    </button>
  );
}
