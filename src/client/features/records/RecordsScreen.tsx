import { Star } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_FAVOURITES, type Exercise } from '../../../shared/exercises.ts';
import { BackLink } from '../../components/BackLink.tsx';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { InfoButton } from '../../components/InfoButton.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useExercises, useSetFavourite } from '../exercises/api.ts';
import { useDisplay } from '../settings/useDisplay.ts';
import { useRecords } from './api.ts';
import { estimateFigure, recordDate, setFigure, spoken } from './format.ts';
import { RecordFigure, type RecordFigureProps } from './RecordFigure.tsx';
import type { ExerciseRecords } from './records.ts';

// Two equal columns of records, and the stars.
const GRID = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_32px] gap-x-3 px-5';

interface CellProps extends RecordFigureProps {
  /** When, or null without a record. */
  note: string | null;
  className?: string;
}

function Cell({ figure, note, className = '' }: CellProps) {
  return (
    <div aria-hidden="true" className={`min-w-0 ${className}`}>
      <RecordFigure figure={figure} />
      {note !== null && <div className="text-[13px] text-mute">{note}</div>}
    </div>
  );
}

interface RowProps {
  exercise: Exercise;
  /** Undefined: a favourite without a record. */
  records: ExerciseRecords | undefined;
  onStar: (star: HTMLButtonElement) => void;
}

function Row({ exercise, records, onStar }: RowProps) {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const heaviest = records?.heaviest ?? null;
  const oneRepMax = records?.oneRepMax ?? null;
  const bodyweight = records?.bodyweight ?? null;
  const favourite = exercise.favourite === true;

  const cells = [
    {
      title: t('records.heaviest'),
      figure: heaviest && setFigure(heaviest, weightUnit, t),
      date: heaviest && recordDate(heaviest, i18n.language),
    },
    {
      title: t('records.oneRepMax'),
      figure: oneRepMax && estimateFigure(oneRepMax, weightUnit, t),
      date: oneRepMax && recordDate(oneRepMax, i18n.language),
    },
  ];
  const reps = bodyweight && {
    figure: setFigure(bodyweight, weightUnit, t),
    date: recordDate(bodyweight, i18n.language),
  };
  const showCells = heaviest !== null || oneRepMax !== null || reps === null;
  const said = [...cells, ...(reps ? [{ title: t('records.bodyweight'), ...reps }] : [])]
    .filter(({ figure }) => figure !== null)
    .map(({ title, figure, date }) => `${title}: ${spoken(figure)}, ${date ?? ''}.`);

  return (
    <li className={`${GRID} items-center border-t border-line py-3.5`}>
      <div className="col-span-2 grid grid-cols-subgrid gap-y-1">
        <span className="col-span-2 text-base font-medium wrap-anywhere text-ink">
          {exercise.name}
          {said.length > 0 && <span className="sr-only">: {said.join(' ')}</span>}
        </span>
        {/* Only done with bodyweight, that is the record; a Bodyweight exercise has its 1RM too. */}
        {showCells &&
          cells.map(({ title, figure, date }) => <Cell key={title} figure={figure} note={date} />)}
        {reps !== null && (
          <Cell
            figure={reps.figure}
            note={t('records.dateBodyweight', { date: reps.date })}
            className={`col-span-2 ${showCells ? 'mt-2' : ''}`}
          />
        )}
      </div>
      <button
        type="button"
        aria-pressed={favourite}
        aria-label={t('records.favourite', { name: exercise.name })}
        onClick={(event) => {
          onStar(event.currentTarget);
        }}
        className="-mx-1.5 flex size-11 items-center justify-center rounded-md text-mute hover:text-ink aria-pressed:text-violet"
      >
        <Star
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className={favourite ? 'fill-current' : ''}
        />
      </button>
    </li>
  );
}

/** Every exercise's records, and which are the favourites that Progress shows. */
export function RecordsScreen() {
  const { t } = useTranslation();
  const exercises = useExercises();
  const records = useRecords();
  const setFavourite = useSetFavourite();
  const [full, setFull] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const known = records.data;
  const listed =
    exercises.data === undefined || known === undefined
      ? undefined
      : exercises.data.filter((e) => e.favourite === true || known.has(e.id));
  const chosen = (exercises.data ?? []).filter((e) => e.favourite === true).length;

  function star(exercise: Exercise, button: HTMLButtonElement) {
    const favourite = exercise.favourite !== true;
    if (favourite && chosen >= MAX_FAVOURITES) {
      opener.current = button;
      setFull(exercise.name);
      return;
    }
    setFavourite.mutate({ exerciseId: exercise.id, favourite });
  }

  const close = () => {
    setFull(null);
  };

  return (
    <>
      <BackLink to="/progress" label={t('nav.progress')} />
      <ScreenHeader title={t('records.title')} />
      {(exercises.isError || records.isError) && (
        <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
          {t('records.loadFailed')}
        </p>
      )}
      {listed?.length === 0 && (
        <EmptyState title={t('records.emptyTitle')} body={t('records.emptyBody')} />
      )}
      {listed !== undefined && listed.length > 0 && (
        <>
          <div className={`${GRID} items-end pb-3`}>
            <span className="label">{t('records.heaviest')}</span>
            <span className="flex h-4 items-center">
              <span aria-hidden="true" className="label">
                {t('records.oneRepMaxShort')}
              </span>
              <span className="sr-only">{t('records.oneRepMax')}</span>
              <InfoButton
                title={t('records.oneRepMax')}
                body={t('records.oneRepMaxNote')}
                source={t('records.oneRepMaxSource')}
              />
            </span>
            <span className="label text-center whitespace-nowrap">
              <span role="status" className="sr-only">
                {t('records.chosen', { chosen, max: MAX_FAVOURITES })}
              </span>
              <span aria-hidden="true">
                {chosen}/{MAX_FAVOURITES}
              </span>
            </span>
          </div>
          <ul className="border-b border-line">
            {listed.map((exercise) => (
              <Row
                key={exercise.id}
                exercise={exercise}
                records={known?.get(exercise.id)}
                onStar={(button) => {
                  star(exercise, button);
                }}
              />
            ))}
          </ul>
        </>
      )}
      {full !== null && (
        <Dialog
          open
          onClose={close}
          title={t('records.fullTitle', { max: MAX_FAVOURITES })}
          description={t('records.fullBody', { name: full })}
          returnFocusRef={opener}
          actions={
            <Button autoFocus onClick={close}>
              {t('common.close')}
            </Button>
          }
        />
      )}
    </>
  );
}
