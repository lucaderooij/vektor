import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutDetail, WorkoutSet } from '../../../shared/workouts.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { useConnection } from '../../pwa/useConnection.ts';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { AddExerciseDialog } from './AddExerciseDialog.tsx';
import {
  activeWorkoutQuery,
  useDiscardWorkout,
  useFinishWorkout,
  useRemoveWorkoutExercise,
} from './api.ts';
import { EditSetDialog } from './EditSetDialog.tsx';
import { exerciseLetter, topSet } from './format.ts';
import { OpenExercise } from './OpenExercise.tsx';

/** Minutes since the start, refreshed every 30 seconds. */
function useElapsedMinutes(startedAt: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return startedAt === undefined
    ? 0
    : Math.max(0, Math.floor((now - Date.parse(startedAt)) / 60_000));
}

type Confirm =
  { kind: 'remove'; id: string; name: string } | { kind: 'discard' } | { kind: 'empty' };

export function ActiveWorkoutScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const active = useQuery(activeWorkoutQuery);
  const canSave = useConnection() === 'ok';
  const workout = active.data ?? null;
  const minutes = useElapsedMinutes(workout?.startedAt);

  if (active.isPending) return <ScreenHeader title={t('workout.title')} />;
  if (active.isError) {
    return (
      <>
        <ScreenHeader title={t('workout.title')} />
        <EmptyState title={t('workout.loadFailed')} body={t(errorMessageKey(active.error))} />
      </>
    );
  }
  if (workout === null) {
    return (
      <>
        <ScreenHeader title={t('workout.title')} />
        <EmptyState title={t('workout.noneTitle')} body={t('workout.noneBody')} />
        <div className="px-5">
          <Link
            to="/workouts"
            className="inline-flex min-h-11 items-center text-violet underline underline-offset-4"
          >
            {t('nav.workouts')}
          </Link>
        </div>
      </>
    );
  }

  const elapsed =
    minutes < 60
      ? t('workout.elapsed', { minutes })
      : t('workout.elapsedLong', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });

  return (
    <WorkoutBody
      workout={workout}
      elapsed={elapsed}
      canSave={canSave}
      onLeave={() => void navigate({ to: '/workouts' })}
    />
  );
}

function WorkoutBody({
  workout,
  elapsed,
  canSave,
  onLeave,
}: {
  workout: WorkoutDetail;
  elapsed: string;
  canSave: boolean;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const finish = useFinishWorkout();
  const discard = useDiscardWorkout();
  const removeExercise = useRemoveWorkoutExercise();
  const opener = useRef<HTMLElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<{ set: WorkoutSet; number: number } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);

  // Only one exercise is open: the one tapped, else the most recently added.
  const exercises = workout.exercises;
  const openExercise = exercises.find((e) => e.id === openId) ?? exercises.at(-1) ?? null;
  const totalSets = exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const failed = finish.error ?? discard.error ?? removeExercise.error;

  function finishWorkout() {
    if (totalSets === 0) {
      setConfirm({ kind: 'empty' });
      return;
    }
    finish.mutate(workout.id, { onSuccess: onLeave });
  }

  return (
    <>
      <ScreenHeader title={t('workout.title')} meta={elapsed} />

      <ul className="border-b border-line">
        {exercises.map((exercise, index) => {
          const letter = exerciseLetter(index);
          if (exercise.id === openExercise?.id) {
            return (
              // The open exercise's own violet border is its rule: no hairline above or below.
              <li key={exercise.id} className="[&+li]:border-t-transparent">
                <OpenExercise
                  key={`${exercise.id}-${exercise.sets.length}`}
                  exercise={exercise}
                  letter={letter}
                  canSave={canSave}
                  justLoggedId={justLoggedId}
                  onLogged={setJustLoggedId}
                  onEditSet={(set, setIndex, el) => {
                    opener.current = el;
                    setEditing({ set, number: setIndex + 1 });
                  }}
                  onRemove={(el) => {
                    opener.current = el;
                    setConfirm({ kind: 'remove', id: exercise.id, name: exercise.name });
                  }}
                />
              </li>
            );
          }
          const top = topSet(exercise.sets);
          return (
            <li key={exercise.id} className="border-t border-line">
              <button
                type="button"
                aria-expanded={false}
                onClick={() => {
                  setOpenId(exercise.id);
                }}
                className="flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left hover:bg-raised"
              >
                <CodeChip code={letter} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-medium text-ink">{exercise.name}</span>
                  <span className="truncate text-[13px] text-mute">
                    {top === null
                      ? t('workout.noSets')
                      : t('workout.setsSummary', { count: exercise.sets.length, top })}
                  </span>
                </span>
                {exercise.sets.length > 0 && (
                  <span className="flex size-[22px] flex-none items-center justify-center rounded-full bg-orange text-on-orange">
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    <span className="sr-only">{t('common.done')}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
        <li className="border-t border-line">
          <button
            type="button"
            disabled={!canSave}
            onClick={(event) => {
              opener.current = event.currentTarget;
              setPicking(true);
            }}
            className="flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left font-medium text-violet hover:bg-raised disabled:opacity-40"
          >
            <span
              aria-hidden="true"
              className="flex size-6 flex-none items-center justify-center rounded-sm bg-violet-soft"
            >
              <Plus size={14} strokeWidth={2} />
            </span>
            {t('workout.addExercise')}
          </button>
        </li>
      </ul>

      <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
        <Button block disabled={!canSave || finish.isPending} onClick={finishWorkout}>
          {t('workout.finish')}
        </Button>
        <Button
          variant="danger-quiet"
          block
          className="mt-2"
          disabled={!canSave || discard.isPending}
          onClick={(event) => {
            opener.current = event.currentTarget;
            setConfirm({ kind: 'discard' });
          }}
        >
          {t('workout.discard')}
        </Button>
        {!canSave && <p className="text-[13px] text-mute">{t('workout.savingOff')}</p>}
        {failed && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(failed))}
          </p>
        )}
      </div>

      <AddExerciseDialog
        open={picking}
        workoutId={workout.id}
        canSave={canSave}
        returnFocusRef={opener}
        onClose={() => {
          setPicking(false);
        }}
        onAdded={setOpenId}
      />

      <EditSetDialog
        key={editing?.set.id ?? 'closed'}
        editing={editing}
        canSave={canSave}
        returnFocusRef={opener}
        onClose={() => {
          setEditing(null);
        }}
      />

      {confirm?.kind === 'remove' && (
        <Dialog
          open
          onClose={() => {
            setConfirm(null);
          }}
          title={t('workout.removeTitle', { name: confirm.name })}
          description={t('workout.removeBody')}
          returnFocusRef={opener}
          actions={
            <>
              <Button
                autoFocus
                onClick={() => {
                  setConfirm(null);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                disabled={removeExercise.isPending}
                onClick={() => {
                  removeExercise.mutate(
                    { workoutId: workout.id, id: confirm.id },
                    {
                      onSettled: () => {
                        setConfirm(null);
                      },
                    },
                  );
                }}
              >
                {t('workout.removeConfirm')}
              </Button>
            </>
          }
        />
      )}

      {(confirm?.kind === 'discard' || confirm?.kind === 'empty') && (
        <Dialog
          open
          onClose={() => {
            setConfirm(null);
          }}
          title={
            confirm.kind === 'empty' ? t('workout.emptyFinishTitle') : t('workout.discardTitle')
          }
          description={
            confirm.kind === 'empty' ? t('workout.emptyFinishBody') : t('workout.discardBody')
          }
          returnFocusRef={opener}
          actions={
            <>
              <Button
                autoFocus
                onClick={() => {
                  setConfirm(null);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                disabled={discard.isPending}
                onClick={() => {
                  discard.mutate(workout.id, {
                    onSuccess: onLeave,
                    onSettled: () => {
                      setConfirm(null);
                    },
                  });
                }}
              >
                {t('workout.discardConfirm')}
              </Button>
            </>
          }
        />
      )}
    </>
  );
}
