import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { routineSummary } from '../routines/format.ts';

interface Props {
  choices: { routine: Routine; today: boolean }[];
  today: string;
  isPending: boolean;
  error: Error | null;
  onChoose: (routine: Routine) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Choose the routine to start: those planned for today are first. */
export function StartRoutineDialog({
  choices,
  today,
  isPending,
  error,
  onChoose,
  returnFocusRef,
  onClose,
}: Props) {
  const { t, i18n } = useTranslation();
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workouts.startFromRoutine')}
      returnFocusRef={returnFocusRef}
      actions={<Button onClick={onClose}>{t('common.cancel')}</Button>}
    >
      <ul className="mt-2 max-h-[50dvh] overflow-y-auto border-b border-line">
        {choices.map(({ routine }) => (
          <li key={routine.id}>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                onChoose(routine);
              }}
              className="flex min-h-[58px] w-full min-w-0 flex-col justify-center border-t border-line px-1 text-left hover:bg-ground disabled:opacity-40"
            >
              <span className="w-full truncate text-base font-medium text-ink">{routine.name}</span>{' '}
              <span className="w-full truncate text-[13px] text-mute">
                {routineSummary(routine, today, t, i18n.language)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {t(errorMessageKey(error))}
        </p>
      )}
    </Dialog>
  );
}
