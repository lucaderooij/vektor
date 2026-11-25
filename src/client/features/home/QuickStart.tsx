import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { ActionBar } from '../../components/ActionBar.tsx';
import { Button } from '../../components/Button.tsx';
import { routineSize } from '../routines/format.ts';
import { ResumeWorkout } from '../workouts/ResumeWorkout.tsx';
import { StartDialog, type StartChoice } from '../workouts/StartDialog.tsx';
import type { Start } from '../workouts/useStart.ts';
import { startChoices, type Day } from './week.ts';

interface Props {
  day: Day;
  routines: Routine[];
  start: Start;
}

/**
 * Starts a workout: asks for today's planned one, a free-form session or another routine. Without
 * routines there is nothing to ask. Resumes the one in progress.
 */
export function QuickStart({ day, routines, start }: Props) {
  const { t } = useTranslation();
  const opener = useRef<HTMLElement | null>(null);
  const [choosing, setChoosing] = useState(false);

  const { planned, others } = startChoices(day, routines);
  const asks = planned.length + others.length > 0;
  const choice = (routine: Routine, isPlanned: boolean): StartChoice => ({
    key: routine.id,
    name: routine.name,
    about: [...(isPlanned ? [t('home.plannedToday')] : []), routineSize(routine, t)].join(' · '),
    onChoose: () => {
      start.start(routine);
    },
  });
  const freeForm: StartChoice = {
    key: 'free-form',
    name: t('home.freeForm'),
    about: t('home.freeFormBody'),
    onChoose: () => {
      start.start(null);
    },
  };

  return (
    <ActionBar>
      {start.inProgress ? (
        <ResumeWorkout workout={start.inProgress} />
      ) : (
        <Button
          variant="primary"
          block
          disabled={start.busy}
          {...(asks ? { 'aria-haspopup': 'dialog' as const } : {})}
          onClick={(event) => {
            if (!asks) {
              start.start(null);
              return;
            }
            opener.current = event.currentTarget;
            setChoosing(true);
          }}
        >
          {t('workouts.start')}
        </Button>
      )}
      {start.error !== null && !choosing && (
        <p role="alert" className="text-[13px] text-danger">
          {t(errorMessageKey(start.error))}
        </p>
      )}

      {choosing && start.inProgress === null && (
        <StartDialog
          title={t('workouts.start')}
          choices={[
            ...planned.map((routine) => choice(routine, true)),
            freeForm,
            ...others.map((routine) => choice(routine, false)),
          ]}
          busy={start.busy}
          error={start.error}
          returnFocusRef={opener}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </ActionBar>
  );
}
