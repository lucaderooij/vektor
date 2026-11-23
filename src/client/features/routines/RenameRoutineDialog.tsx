import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useUpdateRoutine } from './api.ts';

interface Props {
  routine: Routine;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export function RenameRoutineDialog({ routine, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const update = useUpdateRoutine(routine.id);
  const [name, setName] = useState(routine.name);
  const trimmed = name.trim();

  function save() {
    if (trimmed === '') return;
    if (trimmed === routine.name) onClose();
    else update.mutate({ name: trimmed }, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('routines.rename')}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={trimmed === '' || update.isPending} onClick={save}>
            {t('routines.save')}
          </Button>
        </>
      }
    >
      <form
        className="pt-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <TextField
          label={t('routines.nameLabel')}
          value={name}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => {
            setName(event.currentTarget.value);
          }}
          error={update.isError ? t(errorMessageKey(update.error)) : undefined}
        />
      </form>
    </Dialog>
  );
}
