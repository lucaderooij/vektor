import { ArrowDown, ArrowUp } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { applyOrder, moveItem } from '../../../shared/order.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { exerciseLetter } from '../workouts/format.ts';

interface Props {
  /** The exercises of a workout or routine, in their current order. */
  items: readonly { id: string; name: string }[];
  isPending: boolean;
  error: Error | null;
  /** Called with the new order of ids; not when nothing moved. */
  onSave: (ids: string[]) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Reorder exercises with up and down buttons; saved as one change. */
export function ReorderDialog({ items, isPending, error, onSave, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const [order, setOrder] = useState(() => items.map((e) => e.id));
  const [announcement, setAnnouncement] = useState('');
  // The browser drops focus from a button whose row moves: give it back.
  const refocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    refocus.current?.focus();
    refocus.current = null;
  }, [order]);

  // Laid over the exercises as they are now, so one added or removed meanwhile shows up.
  const exercises = applyOrder(items, order);
  const ids = exercises.map((e) => e.id);
  const changed = ids.some((id, index) => id !== items[index]?.id);

  function move(from: number, to: number, button: HTMLElement) {
    const exercise = exercises[from];
    if (!exercise || to < 0 || to >= exercises.length) return;
    if (document.activeElement === button) refocus.current = button;
    setOrder(moveItem(ids, from, to));
    setAnnouncement(
      t('workout.movedTo', { name: exercise.name, n: to + 1, total: exercises.length }),
    );
  }

  const moveClass =
    'flex size-11 flex-none items-center justify-center rounded-md text-violet hover:bg-line active:bg-line aria-disabled:text-faint/50 aria-disabled:hover:bg-transparent';

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workout.reorder')}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => {
              if (changed) onSave(ids);
              else onClose();
            }}
          >
            {t('workout.save')}
          </Button>
        </>
      }
    >
      <ol className="mt-3 max-h-[55dvh] overflow-y-auto">
        {exercises.map((exercise, index) => {
          const last = index === exercises.length - 1;
          return (
            <li
              key={exercise.id}
              className="flex min-h-12 items-center gap-3 border-t border-line pl-1"
            >
              <CodeChip code={exerciseLetter(index)} />
              <span className="min-w-0 flex-1 truncate text-base">{exercise.name}</span>
              {/* aria-disabled, not disabled: a button at the end keeps the focus it has. */}
              <span className="flex flex-none">
                <button
                  type="button"
                  aria-label={t('workout.moveUp', { name: exercise.name })}
                  aria-disabled={index === 0}
                  onClick={(event) => {
                    move(index, index - 1, event.currentTarget);
                  }}
                  className={moveClass}
                >
                  <ArrowUp size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={t('workout.moveDown', { name: exercise.name })}
                  aria-disabled={last}
                  onClick={(event) => {
                    move(index, index + 1, event.currentTarget);
                  }}
                  className={moveClass}
                >
                  <ArrowDown size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {error !== null && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {t(errorMessageKey(error))}
        </p>
      )}
    </Dialog>
  );
}
