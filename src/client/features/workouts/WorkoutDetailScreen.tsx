import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkoutDetail, WorkoutSet } from '../../../shared/workouts.ts';
import { errorCode, errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { useConnection } from '../../pwa/useConnection.ts';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useDiscardWorkout, useRemoveWorkoutExercise, workoutDetailQuery } from './api.ts';
import { EditSetDialog } from './EditSetDialog.tsx';
import { exerciseLetter, workoutDate, workoutDuration, workoutTime } from './format.ts';
import { SetCell } from './OpenExercise.tsx';

export function WorkoutDetailScreen({ workoutId }: { workoutId: string }) {
  const { t } = useTranslation();
  const detail = useQuery(workoutDetailQuery(workoutId));

  if (detail.isPending) return <ScreenHeader title={t('workout.title')} />;
  if (detail.isError) {
    const missing = errorCode(detail.error) === 'not_found';
    return (
      <>
        <ScreenHeader title={t('workout.title')} />
        <EmptyState
          title={missing ? t('history.notFound') : t('workout.loadFailed')}
          body={missing ? '' : t(errorMessageKey(detail.error))}
        />
        <div className="px-5">
          <Link
            to="/workouts"
            className="inline-flex min-h-11 items-center text-violet underline underline-offset-4"
          >
            {t('history.back')}
          </Link>
        </div>
      </>
    );
  }
  return <Detail workout={detail.data} />;
}

type Confirm = { kind: 'remove'; id: string; name: string } | { kind: 'delete' };

function Detail({ workout }: { workout: WorkoutDetail }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const canSave = useConnection() === 'ok';
  const removeExercise = useRemoveWorkoutExercise();
  const deleteWorkout = useDiscardWorkout();
  const opener = useRef<HTMLElement | null>(null);
  const [editing, setEditing] = useState<{ set: WorkoutSet; number: number } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const failed = removeExercise.error ?? deleteWorkout.error;

  return (
    <>
      {/* An installed iPhone app has no browser back button. */}
      <Link
        to="/workouts"
        className="-mb-3 ml-2 inline-flex min-h-11 items-center gap-1 px-3 pt-3 text-sm font-medium text-violet"
      >
        <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        {t('nav.workouts')}
      </Link>
      <ScreenHeader
        title={workoutDate(workout.startedAt, workout.timezone, i18n.language)}
        meta={[
          workoutTime(workout.startedAt, workout.timezone, i18n.language),
          ...(workout.endedAt === null
            ? []
            : [workoutDuration(workout.startedAt, workout.endedAt, t)]),
        ].join(' · ')}
      />

      {workout.exercises.length === 0 && <EmptyState title={t('workout.noSets')} body="" />}

      {workout.exercises.map((exercise, index) => (
        <section
          key={exercise.id}
          aria-labelledby={`dx-${exercise.id}`}
          className="border-t border-line px-5 py-4"
        >
          <div className="flex items-center gap-3.5">
            <CodeChip code={exerciseLetter(index)} />
            <h2
              id={`dx-${exercise.id}`}
              className="min-w-0 flex-1 truncate text-base font-medium text-ink"
            >
              {exercise.name}
            </h2>
            <button
              type="button"
              aria-label={t('workout.remove', { name: exercise.name })}
              disabled={!canSave}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setConfirm({ kind: 'remove', id: exercise.id, name: exercise.name });
              }}
              className="-mr-3 flex size-11 flex-none items-center justify-center rounded-md text-mute hover:bg-raised hover:text-danger disabled:opacity-40"
            >
              <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          {exercise.sets.length === 0 ? (
            <p className="mt-2 text-[13px] text-mute">{t('workout.noSets')}</p>
          ) : (
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {exercise.sets.map((set, setIndex) => (
                <SetCell
                  key={set.id}
                  set={set}
                  index={setIndex}
                  animate={false}
                  onEdit={(el) => {
                    opener.current = el;
                    setEditing({ set, number: setIndex + 1 });
                  }}
                />
              ))}
            </div>
          )}
        </section>
      ))}

      <div className="flex flex-col gap-3 border-t border-line px-5 pt-6 pb-4">
        <Button
          variant="danger-quiet"
          block
          disabled={!canSave || deleteWorkout.isPending}
          onClick={(event) => {
            opener.current = event.currentTarget;
            setConfirm({ kind: 'delete' });
          }}
        >
          {t('history.deleteWorkout')}
        </Button>
        {!canSave && <p className="text-[13px] text-mute">{t('workout.savingOff')}</p>}
        {failed && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(failed))}
          </p>
        )}
      </div>

      <EditSetDialog
        key={editing?.set.id ?? 'closed'}
        editing={editing}
        canSave={canSave}
        returnFocusRef={opener}
        onClose={() => {
          setEditing(null);
        }}
      />

      {confirm !== null && (
        <Dialog
          open
          onClose={() => {
            setConfirm(null);
          }}
          title={
            confirm.kind === 'remove'
              ? t('workout.removeTitle', { name: confirm.name })
              : t('history.deleteTitle')
          }
          description={
            confirm.kind === 'remove' ? t('workout.removeBody') : t('history.deleteBody')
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
                disabled={removeExercise.isPending || deleteWorkout.isPending}
                onClick={() => {
                  if (confirm.kind === 'remove') {
                    removeExercise.mutate(
                      { workoutId: workout.id, id: confirm.id },
                      {
                        onSettled: () => {
                          setConfirm(null);
                        },
                      },
                    );
                  } else {
                    deleteWorkout.mutate(workout.id, {
                      onSuccess: () => void navigate({ to: '/workouts' }),
                      onSettled: () => {
                        setConfirm(null);
                      },
                    });
                  }
                }}
              >
                {confirm.kind === 'remove' ? t('workout.removeConfirm') : t('common.delete')}
              </Button>
            </>
          }
        />
      )}
    </>
  );
}
