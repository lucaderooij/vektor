import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { LastTime } from '../../../shared/workouts.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatReps, workoutDate } from './format.ts';
import { useEffortLabel } from './useEffortLabel.ts';

/** What was done with the open exercise last time: the date and each set. */
export function LastTimeLine({ lastTime }: { lastTime: LastTime }) {
  const { t, i18n } = useTranslation();
  const display = useDisplay();
  const effortLabel = useEffortLabel();
  const id = useId();

  return (
    <div className="mt-3">
      <p id={id} className="label flex justify-between gap-3">
        <span>{t('workout.lastTime')}</span>{' '}
        <span>{workoutDate(lastTime.startedAt, lastTime.timezone, i18n.language)}</span>
      </p>
      <ul
        aria-labelledby={id}
        className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-mute"
      >
        {lastTime.sets.map((set, index) => (
          <li key={index} className="whitespace-nowrap">
            <span className="text-ink">
              {display.weight(set.weightKg)} × {formatReps(set.reps)}
            </span>
            {/* Effort that wasn't recorded is left out: this line only says what is known. */}
            {set.rir !== null && ` ${effortLabel(set.rir)}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
