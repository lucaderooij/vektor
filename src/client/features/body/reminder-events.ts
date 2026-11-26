import { reminderFields, type BodyKind } from '../../../shared/body.ts';
import type { ReminderMoment, Settings } from '../../../shared/settings.ts';

/**
 * What a reminder can be asked at (Future 11a-2): the app opened or come back to the front, the
 * workout screen opened by starting a workout, or Home reached by finishing one.
 */
export type ReminderEvent = 'open' | 'start' | 'finish';

const MORNING_ENDS = 12;

function askedAt(moment: ReminderMoment, event: ReminderEvent, hour: number): boolean {
  switch (moment) {
    case 'open':
      return event === 'open';
    case 'morning':
      return event === 'open' && hour < MORNING_ENDS;
    case 'workoutStart':
      return event === 'start';
    case 'workoutEnd':
      return event === 'finish';
  }
}

/** The due kinds whose reminder asks at this event, at this hour of the device's clock. */
export function remindersFor(
  event: ReminderEvent,
  due: BodyKind[],
  settings: Settings,
  hour: number,
): BodyKind[] {
  return due.filter((kind) => askedAt(settings[reminderFields(kind).moment], event, hour));
}
