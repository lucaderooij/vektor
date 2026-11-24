import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { useRoutines } from '../routines/api.ts';
import { startable } from '../routines/startable.ts';
import { useToday } from '../routines/useToday.ts';
import { useActiveWorkout, useStartWorkout } from './api.ts';
import { displayLocale } from './format.ts';
import { StartRoutineDialog } from './StartRoutineDialog.tsx';

/**
 * Starts a workout, or resumes the one in progress (there is one at a time). With a routine it
 * starts that one; without, a free-form workout or one from a routine to choose.
 */
export function StartOrResume({ routine = null }: { routine?: Routine | null }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const active = useActiveWorkout();
  const start = useStartWorkout();
  const routines = useRoutines();
  const today = useToday();
  const opener = useRef<HTMLElement | null>(null);
  const [choosing, setChoosing] = useState(false);

  const inProgress = active.data ?? null;
  const busy = active.isPending || start.isPending;
  const choices = routine === null ? startable(routines.data ?? [], today) : [];

  const goToWorkout = () => navigate({ to: '/workout' });
  function startFrom(from: Routine | null) {
    start.mutate(from, { onSuccess: () => void goToWorkout() });
  }

  return (
    <section className="flex flex-col gap-2 px-5 pb-6">
      {inProgress ? (
        <>
          <Button variant="primary" block onClick={() => void goToWorkout()}>
            {t('workouts.resume')}
          </Button>
          <p className="text-[13px] text-mute">
            {t('workouts.inProgressSince', {
              time: new Date(inProgress.startedAt).toLocaleTimeString(
                displayLocale(i18n.language),
                { hour: '2-digit', minute: '2-digit' },
              ),
            })}
          </p>
        </>
      ) : (
        <>
          <Button
            variant="primary"
            block
            disabled={busy}
            onClick={() => {
              startFrom(routine);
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
      {start.isError && !choosing && (
        <p role="alert" className="text-[13px] text-danger">
          {t(errorMessageKey(start.error))}
        </p>
      )}

      {choosing && inProgress === null && (
        <StartRoutineDialog
          choices={choices}
          today={today}
          isPending={start.isPending}
          error={start.error}
          returnFocusRef={opener}
          onChoose={startFrom}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </section>
  );
}
