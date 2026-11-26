import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { latestEntry, type BodyEntry, type BodyKind } from '../../../shared/body.ts';
import { FIRST_BIRTH_DATE } from '../../../shared/settings.ts';
import { fromKg, toKg } from '../../../shared/units.ts';
import { Button } from '../../components/Button.tsx';
import { DateField } from '../../components/DateField.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { formatNumber } from '../../components/stepper-math.ts';
import { useToday } from '../routines/useToday.ts';
import { useSettings } from '../settings/api.ts';
import { useAddBodyEntry, useDeleteBodyEntry, useUpdateBodyEntry } from './api.ts';
import { BODY_START, BODY_STEPS, dayLabel, formatBodyValue } from './format.ts';

interface Props {
  kind: BodyKind;
  /** Every entry, of both kinds. */
  entries: BodyEntry[];
  /** Null: a new entry. */
  editing: BodyEntry | null;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/**
 * Adds an entry (today to start, at the latest value) or changes or deletes one. One entry per kind
 * per day: adding on a taken day replaces its value; moving one onto a taken day is refused.
 */
export function EntryDialog({ kind, entries, editing, returnFocusRef, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const { weightUnit } = useSettings();
  const add = useAddBodyEntry();
  const update = useUpdateBodyEntry();
  const remove = useDeleteBodyEntry();
  const steps = BODY_STEPS[kind][weightUnit];
  const shown = (stored: number) =>
    Number(formatNumber(kind === 'weight' ? fromKg(stored, weightUnit) : stored, steps));
  const start = editing ?? latestEntry(entries, kind);

  const [day, setDay] = useState(editing?.measuredOn ?? today);
  const [value, setValue] = useState<number>(
    start ? shown(start.value) : BODY_START[kind][weightUnit],
  );
  const [confirming, setConfirming] = useState(false);

  const taken = entries.find(
    (e) => e.kind === kind && e.measuredOn === day && e.id !== editing?.id,
  );
  const validDay = day !== '' && day >= FIRST_BIRTH_DATE && day <= today;
  const stored = kind === 'weight' ? toKg(value, weightUnit) : value;
  const pending = add.isPending || update.isPending || remove.isPending;
  const label =
    kind === 'weight' ? t('body.valueWeight', { unit: weightUnit }) : t('body.valueBodyFat');
  const date = (d: string) => dayLabel(d, i18n.language, today);

  if (confirming && editing) {
    return (
      <Dialog
        open
        onClose={onClose}
        title={t('body.deleteTitle')}
        description={t('body.deleteBody', {
          value: formatBodyValue(kind, editing.value, weightUnit),
          date: date(editing.measuredOn),
        })}
        returnFocusRef={returnFocusRef}
        actions={
          <>
            <Button autoFocus onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => {
                remove.mutate(editing, { onSuccess: onClose });
              }}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      />
    );
  }

  const title = editing
    ? t(kind === 'weight' ? 'body.editWeight' : 'body.editBodyFat')
    : t(kind === 'weight' ? 'body.addWeight' : 'body.addBodyFat');

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          {editing && (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={pending}
              onClick={() => {
                setConfirming(true);
              }}
            >
              {t('common.delete')}
            </Button>
          )}
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={pending || !validDay || (editing !== null && taken !== undefined)}
            onClick={() => {
              if (editing) {
                update.mutate(
                  { entry: editing, patch: { measuredOn: day, value: stored } },
                  { onSuccess: onClose },
                );
              } else {
                add.mutate({ kind, measuredOn: day, value: stored }, { onSuccess: onClose });
              }
            }}
          >
            {t('body.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 pt-3">
        <DateField
          label={t('body.date')}
          value={day}
          onChange={setDay}
          min={FIRST_BIRTH_DATE}
          max={today}
          aria-invalid={editing !== null && taken !== undefined}
        />
        <NumberStepper
          label={label}
          shortLabel={kind === 'weight' ? weightUnit : '%'}
          increaseLabel={t('common.increase', { name: label })}
          decreaseLabel={t('common.decrease', { name: label })}
          value={value}
          options={steps}
          inputMode="decimal"
          onChange={(next) => {
            if (next !== null) setValue(next);
          }}
        />
        {taken &&
          (editing ? (
            <p role="alert" className="text-[13px] text-danger">
              {t('body.dayTaken', { date: date(day) })}
            </p>
          ) : (
            <p className="text-[13px] text-mute">
              {t('body.replaces', {
                value: formatBodyValue(kind, taken.value, weightUnit),
                date: date(day),
              })}
            </p>
          ))}
      </div>
    </Dialog>
  );
}
