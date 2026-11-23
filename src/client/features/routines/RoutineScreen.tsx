import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowUpDown, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_PLANNED_SETS,
  type PlannedSet,
  type Routine,
  type RoutineExercise,
} from '../../../shared/routines.ts';
import { nextOccurrence } from '../../../shared/schedule.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { ExercisePickerDialog } from '../exercises/ExercisePickerDialog.tsx';
import { ReorderDialog } from '../exercises/ReorderDialog.tsx';
import { ActionRow } from '../workouts/ActionRow.tsx';
import { exerciseLetter } from '../workouts/format.ts';
import {
  useAddRoutineExercise,
  useDeleteRoutine,
  useOrderRoutineExercises,
  usePlannedSets,
  useRemoveRoutineExercise,
  useRoutine,
} from './api.ts';
import { dayText, scheduleText } from './format.ts';
import { withSetAdded } from './plan.ts';
import { PlannedCell } from './PlannedCell.tsx';
import { PlannedSetDialog } from './PlannedSetDialog.tsx';
import { RenameRoutineDialog } from './RenameRoutineDialog.tsx';
import { ScheduleDialog } from './ScheduleDialog.tsx';
import { useToday } from './useToday.ts';

export function RoutineScreen({ routineId }: { routineId: string }) {
  const { t } = useTranslation();
  const routine = useRoutine(routineId);

  if (routine.isPending) return <ScreenHeader title={t('routines.title')} />;
  if (!routine.data) {
    const missing = routine.data === null;
    return (
      <>
        <ScreenHeader title={t('routines.title')} />
        <EmptyState
          title={missing ? t('routines.notFound') : t('routines.loadFailed')}
          body={missing ? '' : t(errorMessageKey(routine.error))}
        />
        <div className="px-5">
          <Link
            to="/routines"
            className="inline-flex min-h-11 items-center text-violet underline underline-offset-4"
          >
            {t('routines.back')}
          </Link>
        </div>
      </>
    );
  }
  return <Builder routine={routine.data} />;
}

type Open =
  | { kind: 'schedule' | 'pick' | 'reorder' | 'rename' | 'delete' }
  | { kind: 'remove'; id: string; name: string }
  | { kind: 'set'; exerciseId: string; setId: string };

function Builder({ routine }: { routine: Routine }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const today = useToday();
  const add = useAddRoutineExercise(routine.id);
  const remove = useRemoveRoutineExercise(routine.id);
  const order = useOrderRoutineExercises(routine.id);
  const deleteRoutine = useDeleteRoutine();
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const failed = remove.error ?? deleteRoutine.error;

  const next = nextOccurrence(routine.schedule, today);
  const editing =
    open?.kind === 'set' ? routine.exercises.find((e) => e.id === open.exerciseId) : undefined;
  const editingSet =
    open?.kind === 'set' ? editing?.sets.find((s) => s.id === open.setId) : undefined;

  function show(dialog: Open, from: HTMLElement) {
    opener.current = from;
    setOpen(dialog);
  }
  const close = () => {
    setOpen(null);
  };

  return (
    <>
      {/* An installed iPhone app has no browser back button. */}
      <Link
        to="/routines"
        className="-mb-3 ml-2 inline-flex min-h-11 items-center gap-1 px-3 pt-3 text-sm font-medium text-violet"
      >
        <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        {t('nav.routines')}
      </Link>
      <ScreenHeader
        title={routine.name}
        meta={t('routines.exercises', { count: routine.exercises.length })}
      />

      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => {
          show({ kind: 'schedule' }, event.currentTarget);
        }}
        className="flex min-h-[58px] w-full items-center gap-3.5 border-t border-line px-5 py-2 text-left hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="sr-only">{t('routines.repeat')}: </span>
          <span className="text-base font-medium text-ink">
            {scheduleText(routine.schedule, t, i18n.language)}
          </span>
          {next !== null && (
            <span className="text-[13px] text-mute">
              {t('routines.next', { day: dayText(next, today, t, i18n.language) })}
            </span>
          )}
        </span>
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-mute" />
      </button>

      {routine.exercises.length === 0 && (
        <EmptyState title={t('routines.noExercisesTitle')} body={t('routines.noExercisesBody')} />
      )}

      {routine.exercises.map((exercise, index) => (
        <PlannedExercise
          key={exercise.id}
          routineId={routine.id}
          exercise={exercise}
          letter={exerciseLetter(index)}
          onEditSet={(set, from) => {
            show({ kind: 'set', exerciseId: exercise.id, setId: set.id }, from);
          }}
          onRemove={(from) => {
            show({ kind: 'remove', id: exercise.id, name: exercise.name }, from);
          }}
        />
      ))}

      <ul>
        <ActionRow
          icon={Plus}
          label={t('workout.addExercise')}
          onClick={(from) => {
            show({ kind: 'pick' }, from);
          }}
        />
        {routine.exercises.length > 1 && (
          <ActionRow
            icon={ArrowUpDown}
            label={t('workout.reorder')}
            onClick={(from) => {
              show({ kind: 'reorder' }, from);
            }}
          />
        )}
      </ul>

      <div className="flex flex-col gap-3 border-t border-line px-5 pt-6 pb-4">
        <Button
          block
          onClick={(event) => {
            show({ kind: 'rename' }, event.currentTarget);
          }}
        >
          {t('routines.rename')}
        </Button>
        <Button
          variant="danger-quiet"
          block
          disabled={deleteRoutine.isPending}
          onClick={(event) => {
            show({ kind: 'delete' }, event.currentTarget);
          }}
        >
          {t('routines.delete')}
        </Button>
        {failed && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(failed))}
          </p>
        )}
      </div>

      <ExercisePickerDialog
        open={open?.kind === 'pick'}
        isPending={add.isPending}
        error={add.error}
        returnFocusRef={opener}
        onClose={close}
        onChoose={(choice) => {
          add.mutate(choice, { onSuccess: close });
        }}
      />

      {open?.kind === 'schedule' && (
        <ScheduleDialog routine={routine} today={today} returnFocusRef={opener} onClose={close} />
      )}

      {open?.kind === 'rename' && (
        <RenameRoutineDialog routine={routine} returnFocusRef={opener} onClose={close} />
      )}

      {open?.kind === 'reorder' && (
        <ReorderDialog
          items={routine.exercises}
          isPending={order.isPending}
          error={order.error}
          returnFocusRef={opener}
          onClose={close}
          onSave={(ids) => {
            order.mutate(ids, { onSuccess: close });
          }}
        />
      )}

      {editing && editingSet && (
        <PlannedSetDialog
          key={editingSet.id}
          routineId={routine.id}
          exercise={editing}
          set={editingSet}
          returnFocusRef={opener}
          onClose={close}
        />
      )}

      {(open?.kind === 'remove' || open?.kind === 'delete') && (
        <Dialog
          open
          onClose={close}
          title={
            open.kind === 'remove'
              ? t('workout.removeTitle', { name: open.name })
              : t('routines.deleteTitle', { name: routine.name })
          }
          description={open.kind === 'remove' ? t('routines.removeBody') : t('routines.deleteBody')}
          returnFocusRef={opener}
          actions={
            <>
              <Button autoFocus onClick={close}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                disabled={remove.isPending || deleteRoutine.isPending}
                onClick={() => {
                  if (open.kind === 'remove') {
                    remove.mutate(open.id, { onSettled: close });
                  } else {
                    deleteRoutine.mutate(routine.id, {
                      onSuccess: () => void navigate({ to: '/routines' }),
                      onSettled: close,
                    });
                  }
                }}
              >
                {open.kind === 'remove' ? t('workout.removeConfirm') : t('common.delete')}
              </Button>
            </>
          }
        />
      )}
    </>
  );
}

function PlannedExercise({
  routineId,
  exercise,
  letter,
  onEditSet,
  onRemove,
}: {
  routineId: string;
  exercise: RoutineExercise;
  letter: string;
  onEditSet: (set: PlannedSet, opener: HTMLElement) => void;
  onRemove: (opener: HTMLElement) => void;
}) {
  const { t } = useTranslation();
  const plan = usePlannedSets(routineId, exercise);

  return (
    <section aria-labelledby={`re-${exercise.id}`} className="border-t border-line px-5 py-4">
      <div className="flex items-center gap-3.5">
        <CodeChip code={letter} />
        <h2
          id={`re-${exercise.id}`}
          className="min-w-0 flex-1 truncate text-base font-medium text-ink"
        >
          {exercise.name}
        </h2>
        <button
          type="button"
          aria-label={t('workout.remove', { name: exercise.name })}
          onClick={(event) => {
            onRemove(event.currentTarget);
          }}
          className="-mr-3 flex size-11 flex-none items-center justify-center rounded-md text-mute hover:bg-raised hover:text-danger"
        >
          <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {exercise.sets.map((set, index) => (
          <PlannedCell
            key={set.id}
            set={set}
            number={index + 1}
            onEdit={(from) => {
              onEditSet(set, from);
            }}
          />
        ))}
        {exercise.sets.length < MAX_PLANNED_SETS && (
          <button
            type="button"
            aria-label={t('workout.addSetTo', { name: exercise.name })}
            onClick={() => {
              plan.change(withSetAdded);
            }}
            className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-sm border border-line px-1 text-center text-violet hover:border-control"
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[11px] font-medium">{t('workout.addSet')}</span>
          </button>
        )}
      </div>
      {plan.error !== null && (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {t(errorMessageKey(plan.error))}
        </p>
      )}
    </section>
  );
}
