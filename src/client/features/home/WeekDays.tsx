import { useTranslation } from 'react-i18next';
import { isoWeekday } from '../../../shared/schedule.ts';
import { DoneTick } from '../../components/ListRow.tsx';
import { weekdayName } from '../routines/format.ts';
import { displayLocale } from '../workouts/format.ts';
import { completedOn, type Day } from './week.ts';

/**
 * The days of the week: a tick when a workout was completed, a small planned cell while a session
 * planned that day isn't. The days aren't buttons (at 320 px they are narrower than 44 px).
 */
export function WeekDays({ days, today }: { days: Day[]; today: string }) {
  const { t, i18n } = useTranslation();

  function spoken(day: Day): string {
    const date = new Intl.DateTimeFormat(displayLocale(i18n.language), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${day.date}T12:00:00Z`));
    return [
      day.date === today ? t('home.todayMark', { day: date }) : date,
      ...completedOn(day).map((w) =>
        t('home.completed', { name: w.routine?.name ?? t('home.freeForm') }),
      ),
      ...day.sessions
        .filter((s) => s.workout === null)
        .map((s) => t('home.planned', { name: s.routine.name })),
    ].join('; ');
  }

  return (
    <ol aria-label={t('home.days')} className="grid grid-cols-7 gap-1 px-5 pb-8">
      {days.map((day) => {
        const isToday = day.date === today;
        const done = completedOn(day).length > 0;
        const open = day.sessions.some((s) => s.workout === null);
        return (
          <li
            key={day.date}
            {...(isToday ? { 'aria-current': 'date' as const } : {})}
            className={`flex min-h-[84px] min-w-0 flex-col items-center rounded-sm border py-2 ${isToday ? 'border-ink' : 'border-line'}`}
          >
            <span className="sr-only">{spoken(day)}</span>
            <span aria-hidden="true" className="label">
              {weekdayName(isoWeekday(day.date), i18n.language, 'short')}
            </span>
            <span
              aria-hidden="true"
              className={`mt-1 text-[21px] leading-none tracking-[-0.03em] ${isToday ? 'font-medium text-ink' : 'font-light text-mute'}`}
            >
              {Number(day.date.slice(8))}
            </span>
            <span aria-hidden="true" className="mt-auto flex h-4 items-center gap-0.5">
              {done && <DoneTick small />}
              {open && (
                <span className="size-4 rounded-sm border border-dashed border-mute max-[359px]:size-3.5" />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
