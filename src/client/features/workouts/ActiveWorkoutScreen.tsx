import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowUpDown, Check, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutDetail, WorkoutExercise, WorkoutSet } from '../../../shared/workouts.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { lastTimeFor } from '../../sync/overlay.ts';
import { ActionRow } from './ActionRow.tsx';
import { AddExerciseDialog } from './AddExerciseDialog.tsx';
import {
  useActiveWorkout,
  useDiscardWorkout,
  useFinishWorkout,
  useLastTimes,
  useRemoveWorkoutExercise,
} from './api.ts';
import { EditSetDialog } from './EditSetDialog.tsx';
import { plannedText } from '../routines/format.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { exerciseLetter } from './format.ts';
import { OpenExercise } from './OpenExercise.tsx';
import { ProgressBar } from './ProgressBar.tsx';
import { ReorderWorkoutDialog } from './ReorderWorkoutDialog.tsx';
import {
  defaultOpen,
  isComplete,
  isPlanned,
  isTicked,
  nextExercise,
  plannedAhead,
  progress,
} from './session.ts';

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

/**
 * After the last planned set the steppers are gone, and Finish workout can come to lie where Log
 * set was. For this long it lets taps go, so a double tap on Log set doesn't finish the workout.
 */
const FINISH_GUARD_MS = 500;

type Confirm =
  { kind: 'remove'; id: string; name: string } | { kind: 'discard' } | { kind: 'empty' };

export function ActiveWorkoutScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const active = useActiveWorkout();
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
            to="/"
            className="inline-flex min-h-11 items-center text-violet underline underline-offset-4"
          >
            {t('notFound.home')}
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
      onLeave={(finished) =>
        void navigate({
          to: '/',
          state: finished ? { endedWorkout: true, finishedWorkout: true } : { endedWorkout: true },
        })
      }
    />
  );
}

function WorkoutBody({
  workout,
  elapsed,
  onLeave,
}: {
  workout: WorkoutDetail;
  elapsed: string;
  /** Home again, the workout finished (true) or discarded. */
  onLeave: (finished: boolean) => void;
}) {
  const { t } = useTranslation();
  const display = useDisplay();
  const finish = useFinishWorkout();
  const discard = useDiscardWorkout();
  const removeExercise = useRemoveWorkoutExercise();
  const lastTimes = useLastTimes();
  const opener = useRef<HTMLElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [editing, setEditing] = useState<{ set: WorkoutSet; number: number } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  // The exercise gone on to from the one before it, until a set is logged.
  const [focusId, setFocusId] = useState<string | null>(null);
  const loggedAt = useRef(-Infinity);
  // Where one more set was asked for, and after how many; it stands until that changes.
  const [extraAt, setExtraAt] = useState<string | null>(null);

  // Only one exercise is open: the one tapped, else the first with planned sets left, else the
  // last one.
  const exercises = workout.exercises;
  const openExercise = exercises.find((e) => e.id === openId) ?? defaultOpen(exercises);
  const next = openExercise && nextExercise(exercises, openExercise.id);
  const setsKey = (e: WorkoutExercise) => `${e.id}-${String(e.sets.length)}`;
  const extra = openExercise !== null && extraAt === setsKey(openExercise);
  // Nothing planned is left to log: finishing is the one thing to do.
  const allDone = openExercise !== null && isComplete(openExercise) && !extra && next === null;
  const totalSets = exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const failed = finish.error ?? discard.error ?? removeExercise.error;

  function summary(exercise: WorkoutExercise): string {
    const top = display.topSet(exercise.sets);
    const count = exercise.sets.length;
    if (!isPlanned(exercise)) {
      return top === null ? t('workout.noSets') : t('workout.setsSummary', { count, top });
    }
    const lastTime = lastTimeFor(lastTimes, exercise.exerciseId, workout);
    const ahead = plannedAhead(exercise, lastTime);
    if (top === null) return plannedText(ahead, display.weight, t);
    return ahead.length === 0
      ? t('workout.setsSummary', { count, top })
      : t('workout.startedSummary', { done: count, count: count + ahead.length, top });
  }

  function finishWorkout() {
    if (allDone && performance.now() - loggedAt.current < FINISH_GUARD_MS) return;
    if (totalSets === 0) {
      setConfirm({ kind: 'empty' });
      return;
    }
    finish.mutate(workout.id, {
      onSuccess: () => {
        onLeave(true);
      },
    });
  }

  return (
    <>
      <ScreenHeader title={workout.routine?.name ?? t('workout.title')} meta={elapsed} />
      <ProgressBar segments={progress(exercises)} />

      <ul className="border-b border-line">
        {exercises.map((exercise, index) => {
          const letter = exerciseLetter(index);
          if (exercise.id === openExercise?.id) {
            return (
              // The open exercise's own violet border is its rule: no hairline above or below.
              <li key={exercise.id} className="[&+li]:border-t-transparent">
                <OpenExercise
                  key={setsKey(exercise)}
                  workoutId={workout.id}
                  exercise={exercise}
                  letter={letter}
                  lastTime={lastTimeFor(lastTimes, exercise.exerciseId, workout)}
                  justLoggedId={justLoggedId}
                  onLog={() => {
                    // It stays open, also when it is open for having planned sets left.
                    setOpenId(exercise.id);
                    setFocusId(null);
                  }}
                  onLogged={(setId) => {
                    loggedAt.current = performance.now();
                    setJustLoggedId(setId);
                    setExtraAt(null);
                  }}
                  extra={extra}
                  onExtra={() => {
                    setExtraAt(setsKey(exercise));
                  }}
                  next={next}
                  onNext={() => {
                    setOpenId(next?.id ?? null);
                    setFocusId(next?.id ?? null);
                  }}
                  focusName={focusId === exercise.id}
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
          return (
            <li key={exercise.id} className="border-t border-line">
              <button
                type="button"
                aria-expanded={false}
                onClick={() => {
                  setOpenId(exercise.id);
                  setFocusId(null);
                }}
                className="flex min-h-[58px] w-full items-center gap-3.5 px-5 py-1.5 text-left hover:bg-raised"
              >
                <CodeChip code={letter} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-medium text-ink">{exercise.name}</span>
                  <span className="line-clamp-2 text-[13px] text-mute">{summary(exercise)}</span>
                </span>
                {isTicked(exercise) && (
                  <span className="flex size-[22px] flex-none items-center justify-center rounded-full bg-orange text-on-orange">
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    <span className="sr-only">{t('common.done')}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
        <ActionRow
          icon={Plus}
          label={t('workout.addExercise')}
          onClick={(el) => {
            opener.current = el;
            setPicking(true);
          }}
        />
        {exercises.length > 1 && (
          <ActionRow
            icon={ArrowUpDown}
            label={t('workout.reorder')}
            onClick={(el) => {
              opener.current = el;
              // The open exercise stays open, also when it is open for being the last one.
              setOpenId(openExercise?.id ?? null);
              setReordering(true);
            }}
          />
        )}
      </ul>

      <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
        <Button
          variant={allDone ? 'primary' : 'secondary'}
          block
          disabled={finish.isPending}
          onClick={finishWorkout}
        >
          {t('workout.finish')}
        </Button>
        <Button
          variant="danger-quiet"
          block
          className="mt-2"
          disabled={discard.isPending}
          onClick={(event) => {
            opener.current = event.currentTarget;
            setConfirm({ kind: 'discard' });
          }}
        >
          {t('workout.discard')}
        </Button>
        {failed && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(failed))}
          </p>
        )}
      </div>

      <AddExerciseDialog
        open={picking}
        workoutId={workout.id}
        returnFocusRef={opener}
        onClose={() => {
          setPicking(false);
        }}
        onAdded={setOpenId}
      />

      {reordering && (
        <ReorderWorkoutDialog
          workout={workout}
          returnFocusRef={opener}
          onClose={() => {
            setReordering(false);
          }}
        />
      )}

      <EditSetDialog
        key={editing?.set.id ?? 'closed'}
        workoutId={workout.id}
        editing={editing}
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
                    onSuccess: () => {
                      onLeave(false);
                    },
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
