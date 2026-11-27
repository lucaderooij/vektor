import { useTranslation } from 'react-i18next';
import { reminderFields, type BodyKind } from '../../../shared/body.ts';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { useSettings, useUpdateSettings } from '../settings/api.ts';
import { REMINDER_STEPS } from './format.ts';

/** A kind's reminder on or off, and every how many days (1–90). */
export function ReminderControls({ kind }: { kind: BodyKind }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const update = useUpdateSettings();
  const field = reminderFields(kind).reminder;
  const reminder = settings[field];
  const label = t('body.every');

  return (
    <>
      <Segmented<'on' | 'off'>
        legend={t('body.reminder')}
        name={`${kind}-reminder`}
        value={reminder.on ? 'on' : 'off'}
        onChange={(value) => {
          update.mutate({ [field]: { ...reminder, on: value === 'on' } });
        }}
        options={[
          { value: 'off', label: t('body.off') },
          { value: 'on', label: t('body.on') },
        ]}
      />
      {reminder.on && (
        <div className="-mt-4 px-5 pb-8">
          <NumberStepper
            label={label}
            shortLabel={t('body.days')}
            increaseLabel={t('common.increase', { name: label })}
            decreaseLabel={t('common.decrease', { name: label })}
            value={reminder.days}
            options={REMINDER_STEPS}
            inputMode="numeric"
            onChange={(days) => {
              if (days !== null && days !== reminder.days) {
                update.mutate({ [field]: { ...reminder, days } });
              }
            }}
          />
        </div>
      )}
    </>
  );
}
