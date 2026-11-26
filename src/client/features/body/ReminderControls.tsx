import { useTranslation } from 'react-i18next';
import { reminderFields, type BodyKind } from '../../../shared/body.ts';
import { isoWeekday } from '../../../shared/schedule.ts';
import type { ReminderMoment } from '../../../shared/settings.ts';
import { InfoButton } from '../../components/InfoButton.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { SelectField } from '../../components/SelectField.tsx';
import { weekdayName } from '../routines/format.ts';
import { useToday } from '../routines/useToday.ts';
import { useSettings, useUpdateSettings } from '../settings/api.ts';
import { REMINDER_STEPS } from './format.ts';

const MOMENTS = {
  open: 'body.momentOpen',
  morning: 'body.momentMorning',
  workoutStart: 'body.momentWorkoutStart',
  workoutEnd: 'body.momentWorkoutEnd',
} as const satisfies Record<ReminderMoment, string>;

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/**
 * A kind's reminder on or off; when it asks (Future 11a-2); and every how many days (1–90) or
 * weekly on a weekday.
 */
export function ReminderControls({ kind }: { kind: BodyKind }) {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const settings = useSettings();
  const update = useUpdateSettings();
  const fields = reminderFields(kind);
  const reminder = settings[fields.reminder];
  const moment = settings[fields.moment];
  const weekday = settings[fields.weekday];
  const label = t('body.every');

  return (
    <>
      <Segmented<'on' | 'off'>
        legend={t('body.reminder')}
        name={`${kind}-reminder`}
        value={reminder.on ? 'on' : 'off'}
        onChange={(value) => {
          update.mutate({ [fields.reminder]: { ...reminder, on: value === 'on' } });
        }}
        options={[
          { value: 'off', label: t('body.off') },
          { value: 'on', label: t('body.on') },
        ]}
      />
      {reminder.on && (
        <div className="-mt-4 flex flex-col gap-5 px-5 pb-8">
          <SelectField<ReminderMoment>
            label={t('body.askWhen')}
            value={moment}
            options={(Object.keys(MOMENTS) as ReminderMoment[]).map((value) => ({
              value,
              label: t(MOMENTS[value]),
            }))}
            onChange={(value) => {
              update.mutate({ [fields.moment]: value });
            }}
            info={
              kind === 'weight' && moment === 'workoutEnd' ? (
                <InfoButton
                  title={t('body.afterWorkoutTitle')}
                  body={t('body.afterWorkoutNote')}
                  source={t('body.afterWorkoutSource')}
                />
              ) : undefined
            }
          />
          <SelectField<'days' | 'weekly'>
            label={t('body.repeat')}
            value={weekday === null ? 'days' : 'weekly'}
            options={[
              { value: 'days', label: t('body.repeatDays') },
              { value: 'weekly', label: t('body.repeatWeekly') },
            ]}
            onChange={(value) => {
              update.mutate({ [fields.weekday]: value === 'days' ? null : isoWeekday(today) });
            }}
          />
          {weekday === null ? (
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
                  update.mutate({ [fields.reminder]: { ...reminder, days } });
                }
              }}
            />
          ) : (
            <SelectField<string>
              label={t('body.weekday')}
              value={String(weekday)}
              options={WEEKDAYS.map((day) => ({
                value: String(day),
                label: weekdayName(day, i18n.language, 'long'),
              }))}
              onChange={(value) => {
                update.mutate({ [fields.weekday]: Number(value) });
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
