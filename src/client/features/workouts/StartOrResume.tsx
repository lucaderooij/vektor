import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { useRoutines } from '../routines/api.ts';
import { routineSummary } from '../routines/format.ts';
import { startable } from '../routines/startable.ts';
import { useToday } from '../routines/useToday.ts';
import { ResumeWorkout } from './ResumeWorkout.tsx';
import { StartDialog } from './StartDialog.tsx';
import { useStart } from './useStart.ts';

/**
 * Starts a workout, or resumes the one in progress (there is one at a time). With a routine it
 * starts that one; without, a free-form workout or one from a routine to choose.
 */
export function StartOrResume({ routine = null }: { routine?: Routine | null }) {
  const { t, i18n } = useTranslation();
  const { inProgress, busy, error, start } = useStart();
  const routines = useRoutines();
  const today = useToday();
  const opener = useRef<HTMLElement | null>(null);
  const [choosing, setChoosing] = useState(false);

  const choices = routine === null ? startable(routines.data ?? [], today) : [];

  return (
    <section className="flex flex-col gap-2 px-5 pb-6">
      {inProgress ? (
        <ResumeWorkout workout={inProgress} />
      ) : (
        <>
          <Button
            variant="primary"
            block
            disabled={busy}
            onClick={() => {
              start(routine);
            }}
          >
            {t('workouts.start')}
          </Button>
          {choices.length > 0 && (
            <Button
              block
              aria-haspopup="dialog"
              disabled={busy}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setChoosing(true);
              }}
            >
              {t('workouts.startFromRoutine')}
            </Button>
          )}
        </>
      )}
      {error !== null && !choosing && (
        <p role="alert" className="text-[13px] text-danger">
          {t(errorMessageKey(error))}
        </p>
      )}

      {choosing && inProgress === null && (
        <StartDialog
          title={t('workouts.startFromRoutine')}
          choices={choices.map((choice) => ({
            key: choice.routine.id,
            name: choice.routine.name,
            about: routineSummary(choice.routine, today, t, i18n.language),
            onChoose: () => {
              start(choice.routine);
            },
          }))}
          busy={busy}
          error={error}
          returnFocusRef={opener}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </section>
  );
}
