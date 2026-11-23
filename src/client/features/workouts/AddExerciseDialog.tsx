import { Plus } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useExercises } from '../exercises/api.ts';
import { useAddWorkoutExercise } from './api.ts';

interface Props {
  open: boolean;
  workoutId: string;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Called with the new workout exercise's id, so the screen can open it. */
  onAdded: (workoutExerciseId: string) => void;
}

/** Pick an exercise by searching, or create one with the typed name. */
export function AddExerciseDialog({ open, workoutId, returnFocusRef, onClose, onAdded }: Props) {
  const { t } = useTranslation();
  // Always loaded, so the list is on the device before the connection goes.
  const exercises = useExercises();
  const add = useAddWorkoutExercise();
  const [query, setQuery] = useState('');

  if (!open) return null;

  // Stays mounted while closed: the next opening starts with an empty search.
  function close() {
    setQuery('');
    onClose();
  }

  const trimmed = query.trim();
  const list = exercises.data ?? [];
  const matches = list.filter((e) => e.name.toLowerCase().includes(trimmed.toLowerCase()));
  const exact = list.some((e) => e.name.toLowerCase() === trimmed.toLowerCase());

  function choose(exercise: { id: string; name: string } | { newName: string }) {
    add.mutate(
      { workoutId, exercise },
      {
        onSuccess: (workoutExerciseId) => {
          onAdded(workoutExerciseId);
          close();
        },
      },
    );
  }

  const rowClass =
    'flex min-h-12 w-full items-center gap-3 border-t border-line px-1 text-left text-base hover:bg-raised disabled:opacity-40';

  return (
    <Dialog
      open
      onClose={close}
      title={t('workout.pickerTitle')}
      returnFocusRef={returnFocusRef}
      actions={<Button onClick={close}>{t('common.cancel')}</Button>}
    >
      <div className="pt-3">
        <TextField
          label={t('workout.pickerSearch')}
          value={query}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => {
            setQuery(event.currentTarget.value);
          }}
        />
        <ul className="mt-3 max-h-[40dvh] overflow-y-auto">
          {trimmed !== '' && !exact && (
            <li>
              <button
                type="button"
                disabled={add.isPending}
                onClick={() => {
                  choose({ newName: trimmed });
                }}
                className={`${rowClass} font-medium text-violet`}
              >
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                {t('workout.pickerCreate', { name: trimmed })}
              </button>
            </li>
          )}
          {matches.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                disabled={add.isPending}
                onClick={() => {
                  choose({ id: exercise.id, name: exercise.name });
                }}
                className={rowClass}
              >
                {exercise.name}
              </button>
            </li>
          ))}
        </ul>
        {exercises.data !== undefined && list.length === 0 && trimmed === '' && (
          <p className="mt-3 text-[13px] text-mute">{t('workout.pickerEmpty')}</p>
        )}
        {add.isError && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {t(errorMessageKey(add.error))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
