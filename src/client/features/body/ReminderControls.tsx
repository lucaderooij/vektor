import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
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
 * A kind's reminder: a closed row with a summary, opened only to change it (the owner, 2026-11-27).
 * Inside: on or off; when it asks (Future 11a-2); and every how many days (1–90) or weekly on a
 * weekday.
 */
export function ReminderControls({ kind }: { kind: BodyKind }) {
  const { t, i18n } = useTranslation();
  const settings = useSettings();
  const update = useUpdateSettings();
  const fields = reminderFields(kind);
  const reminder = settings[fields.reminder];
  const moment = settings[fields.moment];
  const weekday = settings[fields.weekday];
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const summary = reminder.on
    ? `${t(MOMENTS[moment])} · ${
        weekday === null
          ? t('body.everyDays', { count: reminder.days })
          : t('body.everyWeekday', { day: weekdayName(weekday, i18n.language, 'long') })
      }`
    : t('body.off');

  return (
    <section className="border-t border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((was) => !was);
        }}
        className="flex min-h-[58px] w-full items-center gap-3.5 px-5 py-2 text-left hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-medium text-ink">{t('body.reminder')}</span>
          <span className="line-clamp-2 text-[13px] text-mute">{summary}</span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className={`flex-none text-mute transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div id={panelId} hidden={!open} className="pb-3">
        <Segmented<'on' | 'off'>
          flush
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
        {reminder.on && <ReminderFields kind={kind} />}
      </div>
    </section>
  );
}

/** When an on reminder asks, and how often. */
function ReminderFields({ kind }: { kind: BodyKind }) {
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
    <div className="flex flex-col gap-5 px-5 pt-1 pb-5">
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
  );
}
