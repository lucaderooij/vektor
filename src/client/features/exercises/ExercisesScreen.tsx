import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '../../../shared/exercises.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { ListRow } from '../../components/ListRow.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useConnection } from '../../pwa/useConnection.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useCreateExercise, useExercises } from './api.ts';
import { loadOf } from '../../../shared/load.ts';
import { loadSummary } from '../loads/format.ts';
import { EditExerciseDialog } from './EditExerciseDialog.tsx';

export function ExercisesScreen() {
  const { t } = useTranslation();
  const exercises = useExercises();
  const connection = useConnection();
  const { pending } = useOutbox();
  // Renaming and deleting ask the server, and must not overtake changes still waiting to sync.
  const canEdit = connection === 'ok' && pending === 0;
  const create = useCreateExercise();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Exercise | null>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const nameField = useRef<HTMLInputElement>(null);

  function submit() {
    const trimmed = name.trim();
    if (trimmed === '') {
      // Nothing to add: point at the field instead of showing a disabled button at rest.
      nameField.current?.focus();
      return;
    }
    create.mutate(trimmed, {
      onSuccess: () => {
        setName('');
      },
    });
  }

  const list = exercises.data ?? [];

  return (
    <>
      <ScreenHeader
        title={t('exercises.title')}
        {...(list.length > 0 ? { meta: t('exercises.count', { count: list.length }) } : {})}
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
            label={t('exercises.newLabel')}
            placeholder={t('exercises.newPlaceholder')}
            value={name}
            maxLength={80}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => {
              setName(event.currentTarget.value);
              if (create.isError) create.reset();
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
          {t('exercises.add')}
        </Button>
      </form>

      {exercises.isPending && (
        <p className="border-t border-line px-5 py-6 text-mute">{t('exercises.loading')}</p>
      )}

      {exercises.isError && (
        <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-6">
          <p className="text-mute">{t('exercises.loadFailed')}</p>
          <Button
            onClick={() => {
              void exercises.refetch();
            }}
          >
            {t('exercises.retry')}
          </Button>
        </div>
      )}

      {exercises.data !== undefined && list.length === 0 && (
        <EmptyState title={t('exercises.emptyTitle')} body={t('exercises.emptyBody')} />
      )}

      {list.length > 0 && (
        <ul className="border-b border-line">
          {list.map((exercise) => (
            <ListRow
              key={exercise.id}
              title={exercise.name}
              {...(loadOf(exercise).kind === 'bodyweight'
                ? { subtitle: loadSummary(loadOf(exercise), t) }
                : {})}
              trailing={{ kind: 'chevron' }}
              onClick={(event) => {
                openedFrom.current = event.currentTarget;
                setEditing(exercise);
              }}
            />
          ))}
        </ul>
      )}

      <EditExerciseDialog
        key={editing?.id ?? 'closed'}
        exercise={editing}
        canSave={canEdit}
        returnFocusRef={openedFrom}
        onClose={() => {
          setEditing(null);
        }}
      />
    </>
  );
}
