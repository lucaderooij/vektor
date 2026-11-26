# Future 11a-2 — When a body reminder asks (design)

Approved by the owner on 2026-11-26/27 (the proposal in the conversation, approved as a whole). A small
step after 11a, with its own check in "Vektor test".

## Intent

The owner wants to choose when the weigh-in and body fat reminders ask, not only when the app is opened:
for example as a workout starts or ends, or once a week on a set day.

## What is decided

Each kind (weight, body fat) gets, beside its on/off and interval:

- **When it asks** (default: when the app is opened):
  1. **Opening the app**: as now, on opening or coming back to the front.
  2. **Opening it in the morning**: the same, but only before 12:00 on the device's clock. A day it is
     due but the app is only opened later waits for the next morning.
  3. **Starting a workout**: as the workout screen opens after starting one (not on resuming it). The
     workout has started. The one deliberate exception to "never during a workout".
  4. **Finishing a workout**: on Home after a workout is finished (not discarded).
- **How often** (default: every N days, as now): every 1–90 days, or **every week on a weekday**. Weekly
  is due from that weekday on, until an entry or a skip on or after it.
- Skip waits a whole interval (or until the next of that weekday), whichever moment is chosen.
- When the moment doesn't come (no workout for weeks) the reminder stays due; it doesn't fall back to
  another moment. An entry can always be added by hand.
- No push notifications (they would go through Apple's and Google's servers).
- **Finishing a workout, for weight:** an i beside the choice explains that right after training you weigh
  less by the sweat lost, which is how sweat loss is measured (Sawka et al. 2007, ACSM position stand
  "Exercise and fluid replacement", Med Sci Sports Exerc 39(2):377–390, doi
  10.1249/mss.0b013e31802ca597; checked in Crossref 2026-11-27, no updates). Registered in the citation
  register.
- Later, with 11b: a moment "when a workout needs it" (a bodyweight exercise and no weigh-in within 30
  days). Not part of this step.

## Approaches

- **Nested in the reminder object** (`{ on, days, moment, weekday }`): one value per kind, but devices
  with a saved copy from 11a, and changes queued by them, have the object without the new fields.
- **Separate settings fields** (`weightReminderMoment`, `weightReminderWeekday`, and the same for body
  fat), added like every field since Future 2, with defaults: a saved copy without them reads as the
  defaults, and a change of the interval never touches them. **Chosen** (builder's call): it is the
  pattern the settings already use.

## The how (builder's calls)

- Settings: `…ReminderMoment: 'open' | 'morning' | 'workoutStart' | 'workoutEnd'` (default `'open'`);
  `…ReminderWeekday: 1–7 | null` (ISO, 1 = Monday; null = every N days). Columns with checks, an additive
  migration.
- `isReminderDue` handles the weekday: due when the latest of that weekday on or before today is after
  the later of the newest entry and the skip (or there is neither).
- The pop-up decides once per event: an opening (open and morning), the workout screen opened by
  starting one (the history state `startedWorkout`), and Home reached by finishing one
  (`finishedWorkout`). Each event asks only the kinds due whose moment it is.
- Reloading the page on such a screen keeps its history state, so a reminder closed without Skip or an
  entry may ask again then, like reopening the app does.
- The controls: "Ask" (a select of the four moments) and "Repeat" (every N days, or weekly on a
  weekday chosen from a select). Weekday names come from the device's language via `Intl`.

## Not part of this

The 11b moment, push notifications, more than one moment per kind.
