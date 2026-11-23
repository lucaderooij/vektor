import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlannedSet, RoutineExercise } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { useLastTimes } from '../workouts/api.ts';
import { LastTimeLine } from '../workouts/LastTimeLine.tsx';
import { PlanFields, type PlanDraft } from '../workouts/SetFields.tsx';
import { usePlannedSets } from './api.ts';
import { allEqual, withSetChanged, withSetRemoved } from './plan.ts';

interface Props {
  routineId: string;
  exercise: RoutineExercise;
  set: PlannedSet;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Changes one planned set or all of them. Mounted per opening. */
export function PlannedSetDialog({ routineId, exercise, set, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const plan = usePlannedSets(routineId, exercise);
  const lastTime = useLastTimes()?.find((l) => l.exerciseId === exercise.exerciseId) ?? null;
  const [draft, setDraft] = useState<PlanDraft>({
    weightKg: set.weightKg,
    reps: set.reps,
    rir: set.rir,
  });
  const count = exercise.sets.length;
  // A uniform plan changes in one go; one with differing sets isn't flattened by accident.
  const [all, setAll] = useState(() => allEqual(exercise.sets));

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('routines.editSet', { n: exercise.sets.findIndex((s) => s.id === set.id) + 1 })}
      description={exercise.name}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          {count > 1 && (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={plan.isPending}
              onClick={() => {
                plan.change((sets) => withSetRemoved(sets, set.id), onClose);
              }}
            >
              {t('common.delete')}
            </Button>
          )}
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={plan.isPending}
            onClick={() => {
              plan.change((sets) => withSetChanged(sets, set.id, draft, all), onClose);
            }}
          >
            {t('routines.save')}
          </Button>
        </>
      }
    >
      <div>
        {lastTime !== null && <LastTimeLine lastTime={lastTime} />}
        <div className="pt-3">
          <PlanFields
            value={draft}
            onChange={setDraft}
            startWeightKg={lastTime?.sets[0]?.weightKg ?? 0}
          />
        </div>
        {count > 1 && (
          <label className="mt-2 flex min-h-11 items-center gap-3 text-[15px] text-ink">
            <input
              type="checkbox"
              checked={all}
              onChange={(event) => {
                setAll(event.currentTarget.checked);
              }}
              className="size-5 flex-none accent-violet"
            />
            {t('routines.changeAll', { count })}
          </label>
        )}
        {plan.error !== null && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {t(errorMessageKey(plan.error))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
