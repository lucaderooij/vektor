import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LastTime, WorkoutExercise, WorkoutSet } from '../../../shared/workouts.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { CodeChip } from '../../components/ListRow.tsx';
import { useLogSet } from './api.ts';
import { PlannedCell } from '../routines/PlannedCell.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { formatReps } from './format.ts';
import { LastTimeLine } from './LastTimeLine.tsx';
import { isComplete, nextSet, plannedAhead } from './session.ts';
import { SetFields, type SetDraft } from './SetFields.tsx';
import { useEffortLabel } from './useEffortLabel.ts';

interface Props {
  workoutId: string;
  exercise: WorkoutExercise;
  letter: string;
  lastTime: LastTime | null;
  onEditSet: (set: WorkoutSet, index: number, opener: HTMLElement) => void;
  onRemove: (opener: HTMLElement) => void;
  /** The set that was just logged: only that cell animates in. */
  justLoggedId: string | null;
  /** Called as Log set is tapped, before anything changes. */
  onLog: () => void;
  onLogged: (setId: string) => void;
  /** One more set was asked for after the planned ones. */
  extra: boolean;
  onExtra: () => void;
  /** The exercise to go on to once the planned sets are logged; null when none is left. */
  next: { name: string } | null;
  onNext: () => void;
  /** Opened by going on to it: its name takes focus. */
  focusName: boolean;
}

export function SetCell({
  set,
  index,
  animate,
  onEdit,
}: {
  set: WorkoutSet;
  index: number;
  animate: boolean;
  onEdit: (el: HTMLElement) => void;
}) {
  const { t } = useTranslation();
  const display = useDisplay();
  const effortLabel = useEffortLabel();
  return (
    <button
      type="button"
      onClick={(event) => {
        onEdit(event.currentTarget);
      }}
      className={`flex min-h-[84px] flex-col rounded-sm border border-line bg-ground px-2 py-2 text-left hover:border-control ${animate ? 'animate-[enter_180ms_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none' : ''}`}
    >
      {/* The visible text is the accessible name; hidden separators make it read as
          "Set 1: 80 × 8, RIR 2". */}
      <span className="label">{t('workout.setLabel', { n: index + 1 })}</span>
      <span className="sr-only">: </span>
      <span className="mt-1 text-[21px] leading-none font-light tracking-[-0.03em]">
        {display.weight(set.weightKg)}{' '}
        <span className="text-xs font-normal tracking-normal whitespace-nowrap text-mute">
          × {formatReps(set.reps)}
        </span>
      </span>
      <span className="sr-only">, </span>
      <span className="mt-auto pt-0.5 text-[11px] text-mute">{effortLabel(set.rir)}</span>
    </button>
  );
}

/** Ends a grid of set cells with the way to one more. */
export function AddSetCell({
  name,
  onAdd,
}: {
  name: string;
  onAdd: (opener: HTMLElement) => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t('workout.addSetTo', { name })}
      onClick={(event) => {
        onAdd(event.currentTarget);
      }}
      className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-sm border border-line px-1 text-center text-violet hover:border-control"
    >
      <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="text-[11px] font-medium">{t('workout.addSet')}</span>
    </button>
  );
}

/**
 * The open exercise: what was done last time, its logged sets, the one "Now" cell for the set
 * being worked on, the planned sets ahead, the steppers and Log set. Once its planned sets are
 * logged: the way to the next exercise, or to one more set. Keyed by the parent on exercise id +
 * set count, so the draft (and its client id) starts fresh, pre-filled for the next set, after
 * each logged set.
 */
export function OpenExercise({
  workoutId,
  exercise,
  letter,
  lastTime,
  onEditSet,
  onRemove,
  justLoggedId,
  onLog,
  onLogged,
  extra,
  onExtra,
  next,
  onNext,
  focusName,
}: Props) {
  const { t } = useTranslation();
  const display = useDisplay();
  const logSet = useLogSet();
  // Last time may arrive after this opened: it fills in until the user changes something.
  const [edited, setEdited] = useState<SetDraft | null>(null);
  const draft = edited ?? nextSet(exercise, lastTime);
  const [setId] = useState(() => crypto.randomUUID());
  const nowNumber = exercise.sets.length + 1;
  const through = isComplete(exercise) && !extra;
  const ahead = plannedAhead(exercise, lastTime).slice(1);

  // What was tapped is gone then: focus goes to what it brought.
  const name = useRef<HTMLHeadingElement>(null);
  const log = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusName) name.current?.focus();
  }, [focusName]);
  useEffect(() => {
    if (extra) log.current?.focus();
  }, [extra]);

  return (
    <section
      aria-labelledby={`we-${exercise.id}`}
      // 8 px inset + 1 px border + 11 px padding keeps the chip on the 20 px letter column.
      className="mx-2 my-2 rounded-md border border-violet/50 bg-violet-soft/25 px-[11px] py-4"
    >
      <div className="flex items-center gap-3">
        <CodeChip code={letter} />
        <h2
          ref={name}
          tabIndex={-1}
          id={`we-${exercise.id}`}
          className="min-w-0 flex-1 truncate text-[22px] font-semibold tracking-[-0.02em]"
        >
          {exercise.name}
        </h2>
        <button
          type="button"
          aria-label={t('workout.remove', { name: exercise.name })}
          onClick={(event) => {
            onRemove(event.currentTarget);
          }}
          className="-mr-2 flex size-11 flex-none items-center justify-center rounded-md text-mute hover:bg-raised hover:text-danger disabled:opacity-40"
        >
          <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {lastTime !== null && <LastTimeLine lastTime={lastTime} />}

      <div className="mt-4 grid grid-cols-4 gap-1.5">
        {exercise.sets.map((set, index) => (
          <SetCell
            key={set.id}
            set={set}
            index={index}
            animate={set.id === justLoggedId}
            onEdit={(el) => {
              onEditSet(set, index, el);
            }}
          />
        ))}
        {through ? (
          <AddSetCell name={exercise.name} onAdd={onExtra} />
        ) : (
          <div
            className="flex min-h-[84px] flex-col rounded-sm border-[1.5px] border-orange bg-orange-soft px-2 py-2"
            aria-hidden="true"
          >
            <span className="label text-orange">{t('workout.now')}</span>
            <span className="mt-1 text-[21px] leading-none font-light tracking-[-0.03em]">
              {display.weight(draft.weightKg)}{' '}
              <span className="text-xs font-normal tracking-normal whitespace-nowrap text-mute">
                × {formatReps(draft.reps)}
              </span>
            </span>
            <span className="mt-auto pt-0.5 text-[11px] text-mute">
              {t('workout.setLabel', { n: nowNumber })}
            </span>
          </div>
        )}
        {ahead.map((set, index) => (
          <PlannedCell key={index} set={set} number={nowNumber + 1 + index} />
        ))}
      </div>

      {through ? (
        next !== null && (
          <Button variant="primary" block className="mt-4" onClick={onNext}>
            <span className="min-w-0 truncate">{t('workout.next', { name: next.name })}</span>
          </Button>
        )
      ) : (
        <>
          <div className="mt-4">
            <SetFields value={draft} onChange={setEdited} />
          </div>

          <Button
            ref={log}
            variant="primary"
            block
            className="mt-3"
            disabled={logSet.isPending}
            onClick={() => {
              onLog();
              logSet.mutate(
                { workoutId, workoutExerciseId: exercise.id, set: { id: setId, ...draft } },
                {
                  onSuccess: () => {
                    onLogged(setId);
                  },
                },
              );
            }}
          >
            {t('workout.logSet', { n: nowNumber })}
          </Button>
        </>
      )}
      {logSet.isError && (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {t(errorMessageKey(logSet.error))}
        </p>
      )}
    </section>
  );
}
