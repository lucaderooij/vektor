import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { ResumeWorkout } from './ResumeWorkout.tsx';
import { useStart } from './useStart.ts';

/** Starts a workout from a routine, or resumes the one in progress (there is one at a time). */
export function StartOrResume({ routine }: { routine: Routine }) {
  const { t } = useTranslation();
  const { inProgress, busy, error, start } = useStart();

  return (
    <section className="flex flex-col gap-2 px-5 pb-6">
      {inProgress ? (
        <ResumeWorkout workout={inProgress} />
      ) : (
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
      )}
      {error !== null && (
        <p role="alert" className="text-[13px] text-danger">
          {t(errorMessageKey(error))}
        </p>
      )}
    </section>
  );
}
