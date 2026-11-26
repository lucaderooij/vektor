import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../../shared/settings.ts';
import { remindersFor } from './reminder-events.ts';

const settings = (extra: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...extra });
const both = ['weight', 'bodyFat'] as const;

describe('remindersFor', () => {
  it('asks open reminders on an opening, at any hour', () => {
    expect(remindersFor('open', [...both], DEFAULT_SETTINGS, 23)).toEqual(['weight', 'bodyFat']);
  });

  it('asks morning reminders on an opening before 12:00 only', () => {
    const morning = settings({ weightReminderMoment: 'morning' });
    expect(remindersFor('open', [...both], morning, 11)).toEqual(['weight', 'bodyFat']);
    expect(remindersFor('open', [...both], morning, 12)).toEqual(['bodyFat']);
  });

  it('asks a workout-start reminder only as a started workout opens', () => {
    const start = settings({ bodyFatReminderMoment: 'workoutStart' });
    expect(remindersFor('start', [...both], start, 9)).toEqual(['bodyFat']);
    expect(remindersFor('open', [...both], start, 9)).toEqual(['weight']);
    expect(remindersFor('finish', [...both], start, 9)).toEqual([]);
  });

  it('asks a workout-finish reminder only after finishing one', () => {
    const end = settings({ weightReminderMoment: 'workoutEnd' });
    expect(remindersFor('finish', [...both], end, 20)).toEqual(['weight']);
    expect(remindersFor('start', [...both], end, 20)).toEqual([]);
  });

  it('asks nothing that is not due', () => {
    expect(remindersFor('open', ['bodyFat'], DEFAULT_SETTINGS, 9)).toEqual(['bodyFat']);
    expect(remindersFor('open', [], DEFAULT_SETTINGS, 9)).toEqual([]);
  });
});
