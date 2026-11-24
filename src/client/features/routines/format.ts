import type { TFunction } from 'i18next';
import { addDays, type Schedule } from '../../../shared/schedule.ts';
import { displayLocale, workoutDate } from '../workouts/format.ts';

const noon = (date: string) => `${date}T12:00:00Z`;

// Any Monday; weekdays are counted from it.
const MONDAY = '2024-01-01';

/** The short or long name of an ISO weekday (1 = Monday), e.g. "Mon". */
export function weekdayName(day: number, language: string, width: 'short' | 'long'): string {
  return new Intl.DateTimeFormat(displayLocale(language), {
    weekday: width,
    timeZone: 'UTC',
  }).format(new Date(noon(addDays(MONDAY, day - 1))));
}

/** When a routine repeats: "Mon, Thu", "Every 3 days", "Every day" or "Doesn't repeat". */
export function scheduleText(schedule: Schedule, t: TFunction, language: string): string {
  switch (schedule.kind) {
    case 'none':
      return t('routines.noRepeat');
    case 'weekdays':
      return schedule.days.length === 7
        ? t('routines.everyDay')
        : schedule.days.map((day) => weekdayName(day, language, 'short')).join(', ');
    case 'interval':
      return schedule.everyDays === 1
        ? t('routines.everyDay')
        : t('routines.everyDays', { count: schedule.everyDays });
  }
}

/** A day seen from today: "today", "tomorrow", else the date like a workout's ("Thu 26 Nov"). */
export function dayText(date: string, today: string, t: TFunction, language: string): string {
  if (date === today) return t('routines.today');
  if (date === addDays(today, 1)) return t('routines.tomorrow');
  return workoutDate(noon(date), 'UTC', language, new Date(noon(today)));
}
