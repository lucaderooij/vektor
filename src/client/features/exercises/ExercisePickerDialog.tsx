import { Plus } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useExercises } from './api.ts';
import type { ExerciseChoice } from './choose.ts';

interface Props {
  open: boolean;
  isPending: boolean;
  error: Error | null;
  /** The dialog stays open until the parent closes it. */
  onChoose: (choice: ExerciseChoice) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** min-h-12 and no more: names are cut off. */
const ROW_HEIGHT = 48;

/** Pick an exercise by searching, or create one with the typed name. */
export function ExercisePickerDialog({
  open,
  isPending,
  error,
  onChoose,
  returnFocusRef,
  onClose,
}: Props) {
  const { t } = useTranslation();
  // Always loaded, so the list is on the device before the connection goes.
  const exercises = useExercises();
  const [query, setQuery] = useState('');

  // Stays mounted while closed: the next opening starts with an empty search.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setQuery('');
  }

  if (!open) return null;

  const trimmed = query.trim();
  const list = exercises.data ?? [];
  const matches = list.filter((e) => e.name.toLowerCase().includes(trimmed.toLowerCase()));
  const exact = list.some((e) => e.name.toLowerCase() === trimmed.toLowerCase());

  const rowClass =
    'flex min-h-12 w-full items-center gap-3 border-t border-line px-1 text-left text-base hover:bg-raised disabled:opacity-40';

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workout.pickerTitle')}
      returnFocusRef={returnFocusRef}
      actions={<Button onClick={onClose}>{t('common.cancel')}</Button>}
    >
      <div className="flex min-h-0 flex-col pt-3">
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
        {/* As tall as with everything in it: the field must not move while typing. */}
        <ul
          style={{ flexBasis: list.length === 0 ? undefined : (list.length + 1) * ROW_HEIGHT }}
          className="mt-3 max-h-[40dvh] min-h-24 overflow-y-auto"
        >
          {trimmed !== '' && !exact && (
            <li>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  onChoose({ newName: trimmed });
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
                disabled={isPending}
                onClick={() => {
                  onChoose({ id: exercise.id, name: exercise.name });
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
        {error !== null && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {t(errorMessageKey(error))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
