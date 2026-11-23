import { useId, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Routine } from '../../../shared/routines.ts';
import { localDateSchema, MAX_INTERVAL_DAYS, type Schedule } from '../../../shared/schedule.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { useUpdateRoutine } from './api.ts';
import { weekdayName } from './format.ts';

interface Props {
  routine: Routine;
  today: string;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const intervalOptions = { step: 1, min: 1, max: MAX_INTERVAL_DAYS, decimals: 0 };

// A choice looks like a segmented option: the chosen one like the active rail item.
const choiceClass =
  'relative flex min-h-11 cursor-pointer items-center rounded-sm border px-3 text-[15px] font-medium text-mute hover:text-ink has-checked:border-violet/60 has-checked:bg-violet-soft has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet';

/** When a routine repeats: not, on days of the week, or every few days. */
export function ScheduleDialog({ routine, today, returnFocusRef, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const update = useUpdateRoutine(routine.id);
  const { schedule } = routine;
  const [kind, setKind] = useState<Schedule['kind']>(schedule.kind);
  const [days, setDays] = useState(schedule.kind === 'weekdays' ? schedule.days : []);
  const [everyDays, setEveryDays] = useState(schedule.kind === 'interval' ? schedule.everyDays : 2);
  const [startDate, setStartDate] = useState(
    schedule.kind === 'interval' ? schedule.startDate : today,
  );
  const [problem, setProblem] = useState<'routines.chooseDay' | 'routines.invalidDate' | null>(
    null,
  );
  const dateId = useId();
  const problemId = useId();

  const kinds = [
    { value: 'none', label: t('routines.repeatNone') },
    { value: 'weekdays', label: t('routines.repeatWeekdays') },
    { value: 'interval', label: t('routines.repeatInterval') },
  ] as const;

  function save() {
    let next: Schedule;
    if (kind === 'weekdays') {
      if (days.length === 0) {
        setProblem('routines.chooseDay');
        return;
      }
      next = { kind, days };
    } else if (kind === 'interval') {
      if (!localDateSchema.safeParse(startDate).success) {
        setProblem('routines.invalidDate');
        return;
      }
      next = { kind, everyDays, startDate };
    } else {
      next = { kind };
    }
    if (JSON.stringify(next) === JSON.stringify(schedule)) onClose();
    else update.mutate({ schedule: next }, { onSuccess: onClose });
  }

  const invalid = problem === null ? {} : { 'aria-invalid': true, 'aria-describedby': problemId };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('routines.repeat')}
      description={routine.name}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={update.isPending} onClick={save}>
            {t('routines.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pt-3">
        <fieldset className="flex flex-col gap-1 rounded-md border border-line p-1">
          <legend className="sr-only">{t('routines.repeat')}</legend>
          {kinds.map(({ value, label }) => (
            <label key={value} className={`${choiceClass} border-transparent`}>
              <input
                type="radio"
                name="schedule-kind"
                value={value}
                checked={kind === value}
                onChange={() => {
                  setKind(value);
                  setProblem(null);
                }}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </fieldset>

        {kind === 'weekdays' && (
          <fieldset {...invalid}>
            <legend className="label pb-2">{t('routines.days')}</legend>
            <div className="grid grid-cols-4 gap-1.5">
              {WEEKDAYS.map((day) => (
                <label key={day} className={`${choiceClass} justify-center border-line`}>
                  <input
                    type="checkbox"
                    aria-label={weekdayName(day, i18n.language, 'long')}
                    checked={days.includes(day)}
                    onChange={(event) => {
                      setDays(
                        event.currentTarget.checked
                          ? [...days, day].sort((a, b) => a - b)
                          : days.filter((d) => d !== day),
                      );
                      setProblem(null);
                    }}
                    className="sr-only"
                  />
                  {weekdayName(day, i18n.language, 'short')}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {kind === 'interval' && (
          <div className="grid grid-cols-2 items-start gap-3">
            <NumberStepper
              label={t('routines.intervalLabel')}
              shortLabel={t('routines.intervalShort')}
              increaseLabel={t('common.increase', { name: t('routines.intervalName') })}
              decreaseLabel={t('common.decrease', { name: t('routines.intervalName') })}
              value={everyDays}
              onChange={(value) => {
                setEveryDays(value ?? 1);
              }}
              options={intervalOptions}
              inputMode="numeric"
            />
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor={dateId} className="label">
                {t('routines.startDate')}
              </label>
              <input
                id={dateId}
                type="date"
                required
                min="2000-01-01"
                max="2100-12-31"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.currentTarget.value);
                  setProblem(null);
                }}
                className="h-12 w-full min-w-0 appearance-none rounded-md border border-control bg-ground px-2 text-left text-base text-ink focus:border-violet focus:ring-1 focus:ring-violet focus:outline-none aria-invalid:border-danger [&::-webkit-date-and-time-value]:text-left"
                {...invalid}
              />
            </div>
          </div>
        )}

        {problem !== null && (
          <p id={problemId} role="alert" className="text-[13px] text-danger">
            {t(problem)}
          </p>
        )}
        {update.isError && (
          <p role="alert" className="text-[13px] text-danger">
            {t(errorMessageKey(update.error))}
          </p>
        )}
      </div>
    </Dialog>
  );
}
