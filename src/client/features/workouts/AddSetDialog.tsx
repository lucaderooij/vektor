import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { LastTime, WorkoutExercise } from '../../../shared/workouts.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { useLogSet } from './api.ts';
import { startingDraft } from './draft.ts';
import { SetFields, type SetDraft } from './SetFields.tsx';

interface Props {
  workoutId: string;
  exercise: WorkoutExercise;
  lastTime: LastTime | null;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Adds a set to a finished workout. Mounted per opening, so each one gets its own set id. */
export function AddSetDialog({ workoutId, exercise, lastTime, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const logSet = useLogSet();
  const [setId] = useState(() => crypto.randomUUID());
  const [edited, setEdited] = useState<SetDraft | null>(null);
  const draft = edited ?? startingDraft(exercise.sets, lastTime);

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workout.addSetTitle', { n: exercise.sets.length + 1 })}
      description={exercise.name}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={logSet.isPending}
            onClick={() => {
              logSet.mutate(
                { workoutId, workoutExerciseId: exercise.id, set: { id: setId, ...draft } },
                { onSuccess: onClose },
              );
            }}
          >
            {t('workout.addSet')}
          </Button>
        </>
      }
    >
      <div className="pt-3">
        <SetFields value={draft} onChange={setEdited} />
        {logSet.isError && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {t(errorMessageKey(logSet.error))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
