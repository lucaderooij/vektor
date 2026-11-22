import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutSet } from '../../../shared/workouts.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { useDeleteSet, useUpdateSet } from './api.ts';
import { SetFields, type SetDraft } from './SetFields.tsx';

interface Props {
  /** The set being edited and its number (1-based); keyed by the parent per set. */
  editing: { set: WorkoutSet; number: number } | null;
  canSave: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export function EditSetDialog({ editing, canSave, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const update = useUpdateSet();
  const remove = useDeleteSet();
  const [draft, setDraft] = useState<SetDraft | null>(
    editing
      ? { weightKg: editing.set.weightKg, reps: editing.set.reps, rir: editing.set.rir }
      : null,
  );

  if (editing === null || draft === null) return null;
  const failed = update.error ?? remove.error;

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workout.editSetTitle', { n: editing.number })}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button
            variant="danger"
            className="mr-auto"
            disabled={!canSave || remove.isPending}
            onClick={() => {
              remove.mutate(editing.set.id, { onSuccess: onClose });
            }}
          >
            {t('common.delete')}
          </Button>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={!canSave || update.isPending}
            onClick={() => {
              update.mutate({ id: editing.set.id, patch: draft }, { onSuccess: onClose });
            }}
          >
            {t('workout.save')}
          </Button>
        </>
      }
    >
      <div className="pt-3">
        <SetFields value={draft} onChange={setDraft} disabled={!canSave} />
        {!canSave && <p className="mt-3 text-[13px] text-mute">{t('workout.savingOff')}</p>}
        {failed && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {t(errorMessageKey(failed))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
