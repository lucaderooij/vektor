import { ChevronRight } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '../../../shared/exercises.ts';
import { errorCode, errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { TextField } from '../../components/TextField.tsx';
import { loadOf } from '../../../shared/load.ts';
import { loadSummary } from '../loads/format.ts';
import { ShareDialog } from '../loads/ShareDialog.tsx';
import { useDeleteExercise, useExercises, useRenameExercise } from './api.ts';

interface Props {
  /** The exercise being edited; null keeps the dialogs closed. */
  exercise: Exercise | null;
  canSave: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Rename an exercise, set its load (Future 11b-1), or delete it after a second confirmation. */
export function EditExerciseDialog({ exercise, canSave, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const rename = useRenameExercise();
  const remove = useDeleteExercise();
  // The parent keys this component by exercise id, so state starts fresh for each exercise.
  const [name, setName] = useState(exercise?.name ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // After a refusal (used in a workout) deleting again can only fail the same way.
  const [deleteRefused, setDeleteRefused] = useState(false);
  // The load is set in its own dialog, in place of this one, and saved offline too.
  const [sharing, setSharing] = useState(false);
  const loadButton = useRef<HTMLButtonElement>(null);
  const { data: exercises } = useExercises();

  if (exercise === null) return null;
  // The list's copy: a load just set shows at once.
  const current = exercises?.find((e) => e.id === exercise.id) ?? exercise;
  const summary = loadSummary(loadOf(current), t);

  // A rename problem belongs to the name field; a delete refusal is about the exercise itself.
  const renameError = rename.error ? t(errorMessageKey(rename.error)) : undefined;
  const deleteError = remove.error ? t(errorMessageKey(remove.error)) : undefined;

  function save() {
    if (exercise === null) return;
    const trimmed = name.trim();
    if (trimmed === '' || trimmed === exercise.name) {
      onClose();
      return;
    }
    rename.mutate({ id: exercise.id, name: trimmed }, { onSuccess: onClose });
  }

  function confirmDelete() {
    if (exercise === null) return;
    remove.mutate(exercise.id, {
      onSuccess: onClose,
      onError: (error) => {
        setConfirmingDelete(false);
        if (errorCode(error) === 'exercise_in_use') setDeleteRefused(true);
      },
    });
  }

  return (
    <>
      <Dialog
        open={!confirmingDelete && !sharing}
        onClose={() => {
          if (!confirmingDelete && !sharing) onClose();
        }}
        title={t('exercises.editTitle')}
        returnFocusRef={returnFocusRef}
        actions={
          <>
            <Button
              variant="danger"
              className="mr-auto"
              disabled={!canSave || remove.isPending || deleteRefused}
              onClick={() => {
                remove.reset();
                setConfirmingDelete(true);
              }}
            >
              {t('common.delete')}
            </Button>
            <Button onClick={onClose}>{t('common.cancel')}</Button>
            <Button
              variant="primary"
              disabled={!canSave || name.trim() === '' || rename.isPending}
              onClick={save}
            >
              {t('exercises.save')}
            </Button>
          </>
        }
      >
        <form
          className="pt-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <TextField
            label={t('exercises.nameLabel')}
            value={name}
            maxLength={80}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => {
              setName(event.currentTarget.value);
              if (rename.isError) rename.reset();
            }}
            error={renameError}
          />
          <div className="mt-5 flex flex-col gap-1.5">
            <span id="exercise-load" className="label">
              {t('load.title')}
            </span>
            <button
              ref={loadButton}
              type="button"
              aria-labelledby="exercise-load exercise-load-value"
              onClick={() => {
                setSharing(true);
              }}
              className="flex h-12 w-full items-center gap-3 rounded-md border border-control bg-ground px-3 text-left text-base text-ink hover:bg-raised focus:border-violet focus:ring-1 focus:ring-violet focus:outline-none"
            >
              <span id="exercise-load-value" className="min-w-0 flex-1 truncate">
                {summary}
              </span>
              <ChevronRight
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="flex-none text-mute"
              />
            </button>
          </div>
          {!canSave && <p className="mt-3 text-[13px] text-mute">{t('exercises.savingOff')}</p>}
          {deleteError !== undefined && (
            <p role="alert" className="mt-3 text-[13px] text-danger">
              {deleteError}
            </p>
          )}
        </form>
      </Dialog>

      <Dialog
        open={confirmingDelete}
        onClose={() => {
          setConfirmingDelete(false);
        }}
        title={t('exercises.deleteTitle', { name: exercise.name })}
        description={t('exercises.deleteBody')}
        returnFocusRef={returnFocusRef}
        actions={
          <>
            <Button
              autoFocus
              onClick={() => {
                setConfirmingDelete(false);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button variant="danger" disabled={remove.isPending} onClick={confirmDelete}>
              {t('common.delete')}
            </Button>
          </>
        }
      />
      {sharing && (
        <ShareDialog
          exercise={current}
          returnFocusRef={loadButton}
          onClose={() => {
            setSharing(false);
          }}
        />
      )}
    </>
  );
}
