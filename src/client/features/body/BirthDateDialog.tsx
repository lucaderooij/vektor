import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { FIRST_BIRTH_DATE } from '../../../shared/settings.ts';
import { Button } from '../../components/Button.tsx';
import { DateField } from '../../components/DateField.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { useToday } from '../routines/useToday.ts';
import { useUpdateSettings } from '../settings/api.ts';

interface Props {
  birthDate: string | null;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** The birth date, so the age stays right; saved, cleared or left. */
export function BirthDateDialog({ birthDate, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const today = useToday();
  const update = useUpdateSettings();
  const [value, setValue] = useState(birthDate ?? '');
  const valid = value !== '' && value >= FIRST_BIRTH_DATE && value <= today;

  const save = (date: string | null) => {
    update.mutate({ birthDate: date }, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('body.birthDate')}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          {birthDate !== null && (
            <Button
              className="mr-auto"
              disabled={update.isPending}
              onClick={() => {
                save(null);
              }}
            >
              {t('body.clear')}
            </Button>
          )}
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={update.isPending || !valid}
            onClick={() => {
              save(value);
            }}
          >
            {t('body.save')}
          </Button>
        </>
      }
    >
      <div className="pt-3">
        <DateField
          label={t('body.birthDate')}
          value={value}
          onChange={setValue}
          min={FIRST_BIRTH_DATE}
          max={today}
        />
      </div>
    </Dialog>
  );
}
