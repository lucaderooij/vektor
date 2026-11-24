import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { nextOccurrence } from '../../../shared/schedule.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { TextField } from '../../components/TextField.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { exercisesQuery } from '../exercises/api.ts';
import { lastTimesQuery } from '../workouts/api.ts';
import { useCreateRoutine, useRoutines } from './api.ts';
import { dayText } from './format.ts';
import { useToday } from './useToday.ts';

function RoutineRow({ routine, today }: { routine: Routine; today: string }) {
  const { t, i18n } = useTranslation();
  const next = nextOccurrence(routine.schedule, today);
  const summary = [
    t('routines.exercises', { count: routine.exercises.length }),
    ...(next === null ? [] : [t('routines.next', { day: dayText(next, today, t, i18n.language) })]),
  ].join(' · ');
  return (
    <li className="border-t border-line">
      <Link
        to="/routines/$routineId"
        params={{ routineId: routine.id }}
        className="flex min-h-[58px] items-center gap-3.5 px-5 hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium text-ink">{routine.name}</span>
          <span className="truncate text-[13px] text-mute">{summary}</span>
        </span>
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-mute" />
      </Link>
    </li>
  );
}

/** The routines by name; adding one opens it. */
export function RoutinesScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const routines = useRoutines();
  const create = useCreateRoutine();
  const today = useToday();
  const [name, setName] = useState('');
  const nameField = useRef<HTMLInputElement>(null);
  const list = routines.data ?? [];
  // Loaded here too, so a routine can be built without a connection.
  useQuery(exercisesQuery);
  useQuery(lastTimesQuery);

  function submit() {
    if (name.trim() === '') {
      // Nothing to add: point at the field instead of showing a disabled button at rest.
      nameField.current?.focus();
      return;
    }
    create.mutate(name, {
      onSuccess: (routineId) =>
        void navigate({ to: '/routines/$routineId', params: { routineId } }),
    });
  }

  return (
    <>
      <ScreenHeader
        title={t('routines.title')}
        {...(list.length > 0 ? { meta: t('routines.count', { count: list.length }) } : {})}
      />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex items-start gap-2 px-5 pb-5"
        noValidate
      >
        <div className="min-w-0 flex-1">
          <TextField
            ref={nameField}
            label={t('routines.newLabel')}
            placeholder={t('routines.newPlaceholder')}
            value={name}
            maxLength={80}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => {
              setName(event.currentTarget.value);
            }}
            error={create.isError ? t(errorMessageKey(create.error)) : undefined}
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          disabled={create.isPending}
          // Level with the field: the label above it is 16 px plus a 6 px gap.
          className="mt-[22px]"
        >
          {t('routines.add')}
        </Button>
      </form>

      {routines.isPending && (
        <p className="border-t border-line px-5 py-6 text-mute">{t('routines.loading')}</p>
      )}

      {routines.isError && (
        <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-6">
          <p className="text-mute">{t('routines.loadFailed')}</p>
          <Button
            onClick={() => {
              void routines.refetch();
            }}
          >
            {t('routines.retry')}
          </Button>
        </div>
      )}

      {routines.data !== undefined && list.length === 0 && (
        <EmptyState title={t('routines.emptyTitle')} body={t('routines.emptyBody')} />
      )}

      {list.length > 0 && (
        <ul className="border-b border-line">
          {list.map((routine) => (
            <RoutineRow key={routine.id} routine={routine} today={today} />
          ))}
        </ul>
      )}
    </>
  );
}
