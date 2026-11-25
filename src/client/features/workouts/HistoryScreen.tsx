import { SlidersHorizontal } from 'lucide-react';
import { useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '../../components/BackLink.tsx';
import { Button } from '../../components/Button.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { SelectField } from '../../components/SelectField.tsx';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { useExercises } from '../exercises/api.ts';
import { useRoutines } from '../routines/api.ts';
import { useToday } from '../routines/useToday.ts';
import { useHistoryRows } from './api.ts';
import { grouped } from './format.ts';
import {
  exerciseOptions,
  filterRows,
  FREE_FORM,
  rangeIn,
  routineOptions,
  SORTS,
  sortRows,
  spanFor,
  type HistorySearch,
} from './history.ts';
import { HistoryList } from './HistoryList.tsx';
import { firstDay, periodName, rangeFor, rangeProblem, rangeText } from './period.ts';
import { RangeFields } from './RangeFields.tsx';
import { useOfflineData } from './useOfflineData.ts';

const PAGE = 30;
const PERIODS = ['all', 'year', 'month', 'days30', 'range'] as const;
/** The filters' value for leaving everything in; no routine or exercise is called this. */
const ANY = '';

const NO_FILTER = {
  period: undefined,
  from: undefined,
  to: undefined,
  routine: undefined,
  exercise: undefined,
} satisfies HistorySearch;

interface HistoryScreenProps {
  search: HistorySearch;
  onChange: (change: HistorySearch) => void;
}

/** Every completed workout, to sort and filter. */
export function HistoryScreen({ search, onChange }: HistoryScreenProps) {
  const { t, i18n } = useTranslation();
  useOfflineData();
  const today = useToday();
  const { data: rows, isError } = useHistoryRows();
  const { data: routines } = useRoutines();
  const { data: exercises } = useExercises();
  const panelId = useId();
  const filterButton = useRef<HTMLButtonElement>(null);

  const { sort = 'newest', period = 'all', routine, exercise, open = false } = search;
  const { from, to } = search;

  const found = useMemo(() => {
    const span = spanFor({ period, from, to }, today);
    return sortRows(filterRows(rows ?? [], { span, routine, exercise }, routines), sort);
  }, [rows, routines, sort, period, from, to, routine, exercise, today]);
  const shown = Math.min(found.length, Math.max(PAGE, search.show ?? 0));

  const routineChoices = useMemo(() => {
    const choices = [
      { value: ANY, label: t('history.any') },
      { value: FREE_FORM, label: t('home.freeForm') },
      ...routineOptions(rows ?? [], routines).map(({ key, name, gone }) => ({
        value: key,
        label: gone ? t('history.gone', { name }) : name,
      })),
    ];
    return withChosen(choices, routine, t('history.unknown'));
  }, [rows, routines, routine, t]);
  const exerciseChoices = useMemo(() => {
    const choices = [
      { value: ANY, label: t('history.any') },
      ...exerciseOptions(rows ?? [], exercises).map(({ id, name }) => ({ value: id, label: name })),
    ];
    return withChosen(choices, exercise, t('history.unknown'));
  }, [rows, exercises, exercise, t]);

  const range = rangeIn(search);
  const periodText =
    period !== 'range'
      ? periodName(period, today, t, i18n.language)
      : rangeProblem(range) === null
        ? rangeText(range, i18n.language)
        : t('progress.range');
  const labelOf = (choices: Choice[], value: string) =>
    choices.find((choice) => choice.value === value)?.label ?? '';
  const active = [
    ...(period === 'all' ? [] : [periodText]),
    ...(routine === undefined ? [] : [labelOf(routineChoices, routine)]),
    ...(exercise === undefined ? [] : [labelOf(exerciseChoices, exercise)]),
  ];

  // Another list starts at its top.
  const choose = (change: HistorySearch) => {
    onChange({ ...change, show: undefined });
  };

  function choosePeriod(choice: (typeof PERIODS)[number]) {
    choose({
      ...NO_FILTER,
      routine,
      exercise,
      ...(choice === 'all' ? {} : { period: choice }),
      ...(choice === 'range' && period !== 'range'
        ? rangeFor(period, today, firstDay(rows ?? []))
        : {}),
    });
  }

  return (
    <>
      <BackLink to="/" label={t('nav.home')} />
      <ScreenHeader title={t('history.title')} />
      {isError && (
        <p className="border-t border-line px-5 py-6 text-mute">{t('history.loadFailed')}</p>
      )}
      {rows?.length === 0 && (
        <p className="max-w-[42ch] border-t border-line px-5 py-6 text-[15px] text-mute">
          {t('history.empty')}
        </p>
      )}
      {rows !== undefined && rows.length > 0 && (
        <>
          <div className="flex items-end gap-3 px-5 pb-6">
            <div className="min-w-0 flex-1">
              <SelectField
                label={t('history.sort')}
                value={sort}
                options={SORTS.map((value) => ({ value, label: t(`history.${value}`) }))}
                onChange={(value) => {
                  choose({ sort: value === 'newest' ? undefined : value });
                }}
              />
            </div>
            <Button
              ref={filterButton}
              className="flex-none"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => {
                onChange({ open: open ? undefined : true });
              }}
            >
              <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
              {t('history.filter')}
              {active.length > 0 && ` · ${String(active.length)}`}
            </Button>
          </div>

          <div id={panelId} hidden={!open}>
            <Segmented
              legend={t('progress.period')}
              name="period"
              value={period}
              options={PERIODS.map((value) => ({ value, label: t(`progress.${value}`) }))}
              onChange={choosePeriod}
              wrap
            />
            {period === 'range' && <RangeFields range={range} onChange={choose} />}
            <div className="-mt-2 grid gap-4 px-5 pb-8 sm:grid-cols-2 sm:gap-3">
              <SelectField
                label={t('history.routine')}
                value={routine ?? ANY}
                options={routineChoices}
                onChange={(value) => {
                  choose({ routine: value === ANY ? undefined : value });
                }}
              />
              <SelectField
                label={t('history.exercise')}
                value={exercise ?? ANY}
                options={exerciseChoices}
                onChange={(value) => {
                  choose({ exercise: value === ANY ? undefined : value });
                }}
              />
            </div>
          </div>

          {active.length > 0 && (
            <div className="flex items-center gap-2 border-t border-line py-1 pr-0 pl-5">
              <p className="min-w-0 flex-1 text-[15px] wrap-anywhere text-ink">
                {active.join(' · ')}
              </p>
              <Button
                variant="ghost"
                className="flex-none"
                onClick={() => {
                  choose(NO_FILTER);
                  // The button is gone then.
                  filterButton.current?.focus();
                }}
              >
                {t('history.clear')}
              </Button>
            </div>
          )}

          <section aria-labelledby="history-title" className="border-t border-line pt-4">
            <h2 id="history-title" className="label px-5 pb-3">
              <span role="status">
                {t(found.length === rows.length ? 'history.count' : 'history.countOf', {
                  count: rows.length,
                  found: grouped(found.length),
                  total: grouped(rows.length),
                })}
              </span>
            </h2>
            {found.length === 0 ? (
              <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
                {t('history.none')}
              </p>
            ) : (
              <HistoryList
                workouts={found}
                sort={sort}
                shown={shown}
                onShowMore={() => {
                  onChange({ show: shown + PAGE });
                }}
              />
            )}
          </section>
        </>
      )}
    </>
  );
}

interface Choice {
  value: string;
  label: string;
}

/** What is chosen can be gone (deleted, or a list not loaded yet); it still has to be shown. */
function withChosen(choices: Choice[], value: string | undefined, unknown: string): Choice[] {
  return value === undefined || choices.some((choice) => choice.value === value)
    ? choices
    : [...choices, { value, label: unknown }];
}
