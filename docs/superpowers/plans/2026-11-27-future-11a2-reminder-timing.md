# Future 11a-2 — Reminder timing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each body reminder ask on opening, in the morning, at a workout's start or finish, every N
days or weekly on a weekday.

**Architecture:** Four new settings fields (moment and weekday per kind) through the shared schema, the
database and the offline overlay; `isReminderDue` learns the weekday; `BodyReminder` decides per event
(opening, started workout, finished workout) instead of only per opening.

**Tech Stack:** Zod 4, Drizzle (PostgreSQL 18, PGlite in tests), React 19, TanStack Router history state,
Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-27-future-11a2-reminder-timing-design.md`

## Global Constraints

- Defaults: moment `'open'`, weekday `null` (every N days) for both kinds.
- Morning = before 12:00 on the device's clock.
- Weekday: ISO 1–7, 1 = Monday.
- Every string in `en.json` and `nl.json`; the new source in the citation register.
- Touch targets ≥ 44 px, inputs ≥ 16 px, axe clean in both themes, 320 px wide.

## Review Focus

- A device whose saved settings come from 11a (no moment/weekday): reads the defaults, no crash.
- Resuming a workout (not starting one) never asks a workout-start reminder.
- Discarding a workout never asks a workout-finish reminder.
- A weekly reminder skipped on its weekday doesn't ask again until the next one.
- An opening on /workout asks nothing, whatever the moment.

---

### Task 1: The settings fields and the weekday rule

**Files:** `src/shared/settings.ts`, `src/shared/body.ts`, tests beside them; `src/server/db/schema.ts`,
`drizzle/0009_reminder-timing.sql`, `src/server/features/settings/service.ts`, its routes test;
`src/client/sync/overlay.ts` (`Added`); `e2e/body.ts` (`DEFAULTS`).

**Produces:** `reminderMomentSchema`, `type ReminderMoment`, settings fields `weightReminderMoment`,
`bodyFatReminderMoment`, `weightReminderWeekday`, `bodyFatReminderWeekday`; `reminderFields(kind)` gains
`moment` and `weekday`; `isReminderDue` honours the weekday.

- [ ] Tests: settings parse without the fields → defaults; a patch with a moment and a weekday (and 0, 8
      refused); `isReminderDue` weekly: Monday weekday, no entry → due; entry on that Monday → not due
      until the next Monday; skip on Monday → not due on Tuesday; entry on the Sunday before → due on
      Monday. API: a patch saves and reads back the fields.
- [ ] Watch them fail; implement (columns `…_reminder_moment text not null default 'open'` with a check,
      `…_reminder_weekday smallint` with a check 1–7; migration with drizzle-kit); watch them pass.
- [ ] Commit.

### Task 2: The pop-up per event

**Files:** `src/client/features/body/BodyReminder.tsx`, `src/client/features/workouts/origin.ts`
(history state `startedWorkout`, `finishedWorkout`), `useStart.ts`, `ActiveWorkoutScreen.tsx`
(finish passes `finishedWorkout`); a pure helper `remindersFor(event, …)` in
`src/client/features/body/reminder-events.ts` with a unit test.

- [ ] Unit test `remindersFor`: event `open` at 09:00 asks open and morning kinds; at 13:00 only open;
      `start` only workoutStart; `finish` only workoutEnd.
- [ ] End-to-end (`e2e/body-reminder-timing.spec.ts`): a workout-start reminder asks as a started
      workout opens, not on Home and not on resume; a workout-finish one asks on Home after Finish, not
      after Discard; a weekly reminder skipped does not ask again; an open reminder doesn't ask at a
      workout's start.
- [ ] Watch them fail; implement; watch them pass. Commit.

### Task 3: The controls and the i

**Files:** `ReminderControls.tsx`, `en.json`, `nl.json`, `src/shared/citations.ts` (Sawka 2007).

- [ ] End-to-end: choosing "Finishing a workout" and "Weekly" on Monday saves the four fields; the i for
      weight shows the source; axe and 320 px in Dutch in both themes.
- [ ] Watch it fail; implement; pass; citations test passes. Commit.

### Task 4: Full verification

- [ ] `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:e2e`.
