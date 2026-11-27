# Vektor — Plan

Design: [docs/superpowers/specs/2026-11-22-vektor-design.md](docs/superpowers/specs/2026-11-22-vektor-design.md)

**Status (2026-11-27):** version 1 is complete (steps 1–8), and Future 1 (offline saving),
Future 2 (settings), Future 3 (automatic timezone), Future 4 (workout session: last time, and
editing), Future 5 (routine builder tab), Future 6 (planned workouts), Future 7 (the Home tab) and
Future 8 (the Progress tab: totals; Home and History without the Workouts tab), Future 9 (personal
records and favourites), Future 10 (badges), Future 11a (body profile) and 11b-1 (bodyweight share) are
built. Next: Future 11b-2, the charts.

Each step gets a detailed TDD plan in `docs/superpowers/plans/` just before it is built. The owner
checks every visible change in "Vektor test" on the iPhone before it is validated, merged and
deployed (decided 2026-11-24), so that is where an item's owner check under "Done when" is done.
When a step is done: tick it here, add its change log to `CHANGELOG.md`, report it to the owner,
and continue with the next step (see the change flow in [CLAUDE.md](CLAUDE.md)).

## Version 1

Goal: add an exercise, log workouts (exercises with sets of weight, reps and optional RIR), view
completed workouts, and keep everything after restarting the app — installed as a PWA on the
owner's iPhone, reachable over Tailscale, backed up daily.

- [x] **1. Repository, skeleton and CI**
  Private repo `Alpacode-projects/vektor`; Node 24 project with a Vite + React app served by a
  Hono server; dev/build/format/lint/typecheck/test scripts; Playwright set up for iPhone
  (WebKit), Android (Chromium) and desktop; `ci/validate.sh` and `.github/workflows/validate.yml`;
  `/api/health`; a placeholder page.
  Done when:
  - [x] The Validate workflow passes on `main` on the central runner.
  - [x] `npm run dev` shows the placeholder page.
  - [x] Unknown `/api/*` routes return a JSON 404, other paths return the app.

- [x] **2. Database, data model and Docker stack**
  Drizzle schema and first migration (owner user, exercises, workouts, workout_exercises, sets,
  all with `updated_at`); PGlite test harness; Dockerfile; Compose with `app` + `db`,
  healthchecks, migrations on start-up; separate dev database.
  Done when:
  - [x] Integration tests against PGlite pass in CI.
  - [x] `docker compose up` serves the app with a healthy database.
  - [x] Data survives `docker compose down` / `up` (checked with a row written by `psql`; no write
        API exists yet, so the API round-trip is checked again in steps 5 and 7).

- [x] **3. Design foundation (Impeccable)**
  `/impeccable init`; DESIGN.md and design tokens; app shell with navigation (Workouts,
  Exercises); base components (button, number stepper, list row, dialog); i18n wiring; app icon.
  Done when:
  - [x] The shell renders on iPhone, Android and desktop viewports as described in DESIGN.md.
  - [x] The axe accessibility check passes.

- [x] **4. Remote access and PWA**
  Tailscale container with HTTPS serve; manifest, icons, service worker, offline shell, update
  prompt, iOS install hint. Needs the owner: enable HTTPS certificates in the Tailscale admin
  console and create an auth key.
  Done when:
  - [x] The iPhone opens `https://vektor.<tailnet>.ts.net` over Tailscale.
  - [x] Vektor installs to the iPhone home screen and opens as an app.
  - [x] With mobile data off, the installed app opens and shows the offline state.

- [x] **5. Exercises**
  API and screen to add, rename and delete exercises (names unique, case-insensitive; used
  exercises cannot be deleted).
  Done when:
  - [x] Tests pass.
  - [x] An exercise added on the phone is still there after closing and reopening the app.

- [x] **6. Logging a workout**
  Start or resume a workout; add exercises (including creating one inline); log, edit and delete
  sets with weight, reps and RIR (+/− buttons and typing); remove an exercise; finish or discard.
  The service must refuse adding an exercise that belongs to another user (the database's
  ownership keys cannot cover exercises, because library exercises will have no owner).
  Done when:
  - [x] The end-to-end test logs a full workout on iPhone and Android viewports.
  - [x] Reloading mid-workout resumes the workout.
  - [x] The owner can log a workout on the iPhone.

- [x] **7. History**
  Completed workouts by date, newest first; workout detail with edit and delete.
  Done when:
  - [x] A completed workout is listed and editable after closing the app.
  - [x] It is still there after restarting the containers.

- [x] **8. Backups**
  `backup` service: daily `pg_dump` into `D:\vektor-backup` (create the folder if missing),
  14-day retention, catch-up backup when the newest one is older than 24 hours; on-demand backup
  and restore scripts.
  Done when:
  - [x] A backup file appears on schedule and on demand.
  - [x] Restoring a backup into a scratch database reproduces the data (automated check).

## Future

Not built in version 1, but the design leaves room for each. In the owner's priority order:

### 1. Offline saving ✓
Log and edit workouts without a connection; changes sync when back online. Prepared for by
client-generated IDs, idempotent creates and `updated_at` on every table. Plan:
`docs/superpowers/plans/2026-11-22-future-1-offline-saving.md`.

Done when:
- [x] A whole workout can be logged with the server unreachable, survives closing and
      reopening the app, and syncs once the server is back. The end-to-end test does this on
      iPhone, Android and desktop viewports; on Chromium it also does it fully offline with
      the service worker.
- [x] A workout started online stays visible when the app is reopened with the server down
      (end-to-end).
- [x] Changes the server refuses are reported and kept until a confirmed discard
      (end-to-end).
- [x] The owner logs a set on the iPhone with mobile data off, reopens the app, turns data
      back on, and sees the set synced. Passed 2026-11-22.

Items 2–12 are the former "Extra functionality", one feature each. They are ordered so that a
feature comes after the features it builds on (decided 2026-11-22).

### 2. Settings ✓
A settings screen. Every choice is saved per user, so it carries over to accounts (item 13) later.
- **Units:** metric or imperial (decided 2026-11-22). Weights are always stored in kg. Imperial
  shows and enters pounds: values are converted when shown and entered, and the steppers move in
  pound steps. Storage must keep enough precision that a weight typed in pounds shows the same
  number again.
- **Effort unit:** RIR or RPE. Stored as RPE; RIR = 10 − RPE.
- **Theme:** light or dark.
- **Language:** English or Dutch. Every later feature adds its Dutch strings too.

Comes first because every later screen shows weights, volume and effort through these settings.
Design: `docs/superpowers/specs/2026-11-22-future-2-settings-design.md`. Plan:
`docs/superpowers/plans/2026-11-22-future-2-settings.md`.

Done when:
- [x] Each choice applies at once on every screen, is saved per user on the server, and works
      offline (synced later). End-to-end on iPhone, Android and desktop viewports.
- [x] A weight typed in pounds shows the same number again (unit test over every 0.01 lb step
      to 2204 lb; end-to-end with 45 lb).
- [x] The light theme passes axe and the token contrast test, and is on the first frame.
- [x] Every English string has a Dutch one (test).
- [x] The owner checks the light theme and the settings in the installed app on the iPhone.
      Passed 2026-11-22.

### 3. Automatic timezone ✓
On every app load, Vektor quietly reads the device's timezone in the background and saves it to
the user's settings when it has changed (decided 2026-11-22). No prompt and no visible wait. The
settings screen shows it read-only. New workouts already record the device timezone. This one is
used for "this week" and "today" on the Home tab and in progress stats.
Design: `docs/superpowers/specs/2026-11-23-future-3-timezone-design.md`. Plan:
`docs/superpowers/plans/2026-11-23-future-3-timezone.md`.

Done when:
- [x] Opening the app saves the device timezone when it differs, with no notice or sync count,
      also when the server is unreachable (synced later). End-to-end on iPhone, Android and
      desktop viewports, in Tokyo and New York.
- [x] A refused timezone is dropped silently and not retried in a loop (unit tests).
- [x] Settings shows it read-only with its UTC offset, in English and Dutch, and passes axe.
- [x] The owner checks it in the installed app on the iPhone.

### 4. Workout session: last time, and editing ✓
Builds on the version 1 workout screen.

Already in place:
- the active exercise with its name;
- weight, reps and RIR adjustable with +/− buttons or by typing;
- adding sets;
- editing and deleting sets during and after a workout;
- removing an exercise.

Added:
- **Last time:** last time's stats for the active exercise (sets, weight, reps, effort from the
  most recent completed workout with that exercise). The first set is pre-filled from them.
- **Effort unit:** effort shown as RIR or RPE, following the setting from item 2 (already so since
  item 2; last time follows it too).
- **Rearranging:** reorder the exercises in a workout.
- **Editing a finished workout:** add an exercise to a completed workout, and sets to it.

Design: `docs/superpowers/specs/2026-11-23-future-4-workout-session-design.md`. Plan:
`docs/superpowers/plans/2026-11-23-future-4-workout-session.md`.

Done when:
- [x] The open exercise shows last time in the chosen units and effort unit, in English and
      Dutch, and the first set starts from it; a value already changed is kept. End-to-end on
      iPhone, Android and desktop viewports.
- [x] A workout finished with the server unreachable is the next one's last time (end-to-end).
- [x] Exercises are reordered by tap and by keyboard, in progress and finished, also with the
      server unreachable (end-to-end).
- [x] An exercise and its sets are added to a finished workout (end-to-end).
- [x] The new parts pass axe; last time also in the light theme.
- [x] The owner checks it in the installed app on the iPhone. Passed 2026-11-23.

### 5. Routine builder tab ✓
Create, customise and manage workout sessions (routines). Each has exercises with planned sets,
weight, reps and effort. They can be recurring (e.g. weekdays or every n days). Everything that
plans a workout builds on this.
Design: `docs/superpowers/specs/2026-11-24-future-5-routines-design.md`. Plan:
`docs/superpowers/plans/2026-11-24-future-5-routines.md`.

Done when:
- [x] A routine is created, named, filled with exercises (also one created inline) and planned
      sets, reordered, renamed and deleted, and is on the server and there after a reload.
      End-to-end on iPhone, Android and desktop viewports.
- [x] It repeats on days of the week or every n days, and shows its next day.
- [x] A routine built with the server unreachable survives reopening the app and syncs; a change
      to one deleted on another device is reported and re-creates nothing (end-to-end).
- [x] Units, effort unit, English and Dutch; axe in both themes; fits 320 px.
- [x] The owner checks it in the installed app on the iPhone. Passed 2026-11-24.

### 6. Workout session: planned workouts ✓
Start a workout from a routine:
- the session screen lists all planned exercises (name, planned sets, weight, reps);
- the active exercise shows its planned sets, pre-filled from the plan and last time (item 4),
  and adjustable with buttons.

**Drawings** of exercises come from the knowledge base (item 12). Until then the screen shows
none.

Design: `docs/superpowers/specs/2026-11-24-future-6-planned-workouts-design.md`. Plan:
`docs/superpowers/plans/2026-11-24-future-6-planned-workouts.md`.

Done when:
- [x] A workout is started from a routine, on its screen and from Workouts (today's first), lists
      the planned exercises under the progress bar, and is logged against the plan, set by set and
      exercise by exercise; the server has both. End-to-end on iPhone, Android and desktop
      viewports.
- [x] Sets start from the plan and, where it is open, from last time or today's changed value
      (unit tests; end-to-end).
- [x] The plan stays when the routine is changed or deleted (end-to-end).
- [x] A workout started from a routine with the server unreachable survives reopening the app and
      syncs, also when the routine was deleted meanwhile (end-to-end).
- [x] Units, effort unit, English and Dutch; axe in both themes; fits 320 px.
- [x] The owner checks it in the installed app on the iPhone. Passed 2026-11-24.

### 7. Home tab ✓
- Week days at the top, with planned sessions marked and today highlighted.
- Today's workout: completed, or a quick start for the planned one.
- A widget with completed / planned workouts and completed / planned volume this week.
- A quick-start button that offers the planned workout or a free-form session.

Needs routines (item 5), planned workouts (item 6) and the timezone (item 3).

Design: `docs/superpowers/specs/2026-11-24-future-7-home-design.md`. Plan:
`docs/superpowers/plans/2026-11-24-future-7-home.md`.

Done when:
- [x] The app opens on Home. The week shows planned and completed sessions and today, and follows
      the day and the week while the app stays open. End-to-end on iPhone, Android and desktop
      viewports.
- [x] Today's planned workout is started in one tap and shows as completed afterwards; Start
      workout offers it, a free-form session and the other routines (end-to-end).
- [x] Completed and planned workouts and volume are right (unit tests), also for a workout logged
      with the server unreachable, before and after it syncs (end-to-end).
- [x] Opened at Home only, everything the other screens need is on the device (end-to-end).
- [x] Units, English and Dutch; axe in both themes; fits 320 px, the five tabs' labels too.
- [x] The owner checks it in "Vektor test" on the iPhone (2026-11-24: passed).

### 8. Progress tab: totals ✓
The Progress tab, starting with totals: time spent, completed workouts, completed volume and average
volume per session, beside each other. Tapping them opens a totals page (not in the navigation bar)
where the period Progress shows is chosen, or a date range, which Progress never shows (the owner,
2026-11-24).

Design: `docs/superpowers/specs/2026-11-24-future-8-totals-design.md`. Plans:
`docs/superpowers/plans/2026-11-24-future-8-totals.md` and, for the owner's changes,
`docs/superpowers/plans/2026-11-24-future-8-totals-page.md`.

Done when:
- [x] Progress shows the four metrics beside each other for the chosen period, and they open the
      totals page. End-to-end on iPhone, Android and desktop viewports.
- [x] The period (all time, year, month, last 30 days) is chosen there, saved per user, kept when the
      app is reopened, and chosen with the server unreachable and synced later (end-to-end).
- [x] A date range is added up there, counts both its days, and never reaches Progress (end-to-end).
- [x] The totals are what History adds up to (unit tests), also for a workout finished or deleted with
      the server unreachable, before and after it syncs (end-to-end).
- [x] A total volume from 100 000 is shown in thousands on Progress, exactly on the totals page.
- [x] Opened at Home only, the totals are on the device (end-to-end).
- [x] Units, English and Dutch; axe in both themes; both screens fit 320 px.
- [x] The owner checks it in "Vektor test" on the iPhone: passed (2026-11-24).
- [x] Validated, merged and deployed (2026-11-25), together with the next part: six Dutch tab labels are too close
      together under 360 px on Linux, which its tests rightly refuse. The owner chose to remove the
      Workouts tab over a fix of the labels (2026-11-24).

### 8b. Home and History, without the Workouts tab ✓
Asked for by the owner on 2026-11-24, after the totals. Home lists only today's workouts, at most three,
with a subtle "All history" under them; the History page (not in the navigation bar) sorts and filters
all workouts.

Design: `docs/superpowers/specs/2026-11-24-history-design.md`. Plan:
`docs/superpowers/plans/2026-11-24-history.md`.

Done when:
- [x] Five tabs; `/workouts` is gone; a workout is started, resumed, finished and discarded from Home
      (end-to-end on iPhone, Android and desktop viewports).
- [x] Home lists only today's workouts, newest first, at most three, and leads to History (end-to-end).
- [x] History sorts (newest, oldest, longest, most volume) and filters (period, date range, routine,
      exercise) all workouts (unit tests and end-to-end), also those changed on this device with the
      server unreachable, before and after they sync (end-to-end).
- [x] Sort, filter, the number shown and the place are kept when a workout is opened and left
      (end-to-end).
- [x] The 30 newest workouts' details are on the device (end-to-end).
- [x] Units, English and Dutch; axe in both themes; fits 320 px; five tabs' labels keep apart on Linux
      too.
- [x] The owner checks it in "Vektor test" on the iPhone: passed (2026-11-25).
- [x] The owner's changes after it: at most three sessions on Home, planned ones included; Start workout
      fixed above the navigation bar; Show more's place; explanations behind an i (end-to-end).
- [x] The owner checks those in "Vektor test" on the iPhone: passed (2026-11-25).
- [x] Validated, merged and deployed (2026-11-25).

Afterwards (2026-11-25): the server's paged list (`GET /api/workouts?status=completed`) is gone.

### 9. Progress: personal records and favourites ✓
PRs for up to 3 favourited exercises on the Progress tab (5 until the owner's check on 2026-11-25). They are subtly pressable and open all
PRs, where exercises can be favourited and unfavourited.

Design: `docs/superpowers/specs/2026-11-25-future-9-records-design.md`. Plan:
`docs/superpowers/plans/2026-11-25-future-9-records.md`.

Done when:
- [x] Progress shows the records of the favourites, at most three, and they open every exercise's, where
      favourites are chosen and taken off. End-to-end on iPhone, Android and desktop viewports.
- [x] The heaviest set, the estimated 1RM (with its sources) and the most reps with bodyweight are right
      (unit tests), also for a workout finished, changed or deleted with the server unreachable, before
      and after it syncs (end-to-end).
- [x] A favourite is chosen with the server unreachable, survives reopening the app and syncs; a fourth is
      refused on the device and on the server, also when two come at once (end-to-end).
- [x] Opened at Home only, the records are on the device (end-to-end).
- [x] Units, English and Dutch; axe in both themes; both screens fit 320 px.
- [x] The owner checks it in "Vektor test" on the iPhone (passed 2026-11-25, with changes asked).
- [x] As asked after that check: the records on Progress beside each other, the stars in the middle of
      their rows, and every pop-up of the app in the middle of the screen, pushed up by the on-screen
      keyboard as far as it must (end-to-end, with a reported keyboard).
- [x] The owner checks those changes in "Vektor test" on the iPhone (2026-11-25: the pop-up jerks when the
      keyboard opens or closes; the records on Progress must be one row).
- [x] The records on Progress are one row of at most three, each centred; three favourites on the records
      page and the server too (proposed and chosen by the owner).
- [x] A pop-up doesn't jerk when the keyboard opens or closes, and is in the middle of the screen unless
      the keyboard would cover it: iOS doesn't move the screen for its fields (end-to-end; the first fix
      left Rename routine jerking and moved Edit exercise too high).
- [x] The owner checks that in "Vektor test" on the iPhone: passed (2026-11-25).
- [x] Validated, merged and deployed (2026-11-25).

### 10. Progress: badges ✓
- The Progress tab shows the 3 most recent badges.
- A badges screen shows earned and still-available badges, each with its own logo, name and
  progress.
- **Tiers** (the owner, 2026-11-25): a badge has tiers, each reached at a higher amount of the same
  thing. For example, bench pressed X, Y and Z of weight are three tiers of one badge.
- **No badge is designed here** (the owner, 2026-11-25): every badge and tier shows the same
  temporary placeholder for its logo. The designs are item 14, after the knowledge base.

Badges build on totals (item 8) and PRs (item 9).

The owner chose badges that don't need to know which exercise is which (2026-11-26): workouts, volume,
time, records beaten, and per exercise "stronger than the first time". Badges of named lifts wait for
the knowledge base (item 12).

Design: `docs/superpowers/specs/2026-11-26-future-10-badges-design.md`. Plan:
`docs/superpowers/plans/2026-11-26-future-10-badges.md`.

Done when:
- [x] Progress shows the 3 most recent badges, and they open the badges page with the earned and the
      still-available ones, each with its logo, name, tiers and progress. End-to-end on iPhone, Android
      and desktop viewports.
- [x] Every tier is reached in the right workout, with its date (unit tests), also for a workout
      finished or deleted with the server unreachable, before and after it syncs (end-to-end).
- [x] Every badge and tier shows the same placeholder logo.
- [x] Units, English and Dutch; axe in both themes; both screens fit 320 px.
- [x] The owner checks it in "Vektor test" on the iPhone: passed (2026-11-26).

### 11. Progress: charts
Easy, intuitive, customisable progress charts that can be saved and update with new data. Their purpose
(the owner, 2026-11-26): to tell whether the lifts are still going up. Built in two steps, each with its
own check in "Vektor test": 11a, then 11b (the owner, 2026-11-26).

Before 11a, a small step of its own: the **citation register** and the yearly check ✓ (the owner's rule,
2026-11-26), so every source 11a and 11b add is registered and checked from the start. Design:
`docs/superpowers/specs/2026-11-26-citation-register-design.md`. Plan:
`docs/superpowers/plans/2026-11-26-citation-register.md`. Built 2026-11-26: the four sources checked
(all valid), the test, the Crossref script and the scheduled task.

#### 11a. Body profile
Design: `docs/superpowers/specs/2026-11-26-future-11a-body-profile-design.md`.

A section in Settings (the owner, 2026-11-26) with:
- **Sex:** female, male or not stated. Anything that needs a sex is hidden while it is not stated.
- **Height:** cm, or ft/in with imperial.
- **Birth date**, so the age stays right.
- **Weight:** a dated history of weigh-ins, the latest shown; kg or lb by the setting.
- **Body fat %:** optional and approximate, dated like weight.
- **Reminders** (the owner, 2026-11-26): recurring reminders to add an entry, turned on or off, at an
  interval the user chooses. The reminder pop-up can be skipped. An entry can always be added by hand.
  Approved 2026-11-26: weight and body fat each have their own on/off and interval (every 1–90 days;
  weekly and monthly to start). The reminder is a pop-up in the middle of the screen when the app is
  opened and an entry is due, never during a workout, with "Add entry" and "Skip" (until the next
  interval). Only when the app is opened: push notifications would go through Apple's and Google's
  servers.
- Weigh-ins and body fat entries are added, changed and deleted in Settings; a new one starts at today.
Every field may be left empty. It stays on the owner's server. Used for a bodyweight chart and strength
relative to bodyweight as a chart measure (11b).

Entries don't expire (the owner, 2026-11-26, option B): every weigh-in and body fat entry stays in the
history and the charts. Where a workout's figure is calculated from bodyweight, it uses the weigh-in
closest to the workout's day, at most 30 days before or after it (11b); body fat has no such limit while
nothing is calculated from it.

Plan: `docs/superpowers/plans/2026-11-26-future-11a-body-profile.md`.

Done when:
- [x] Settings has the Body profile section: sex, height (cm or ft/in), birth date with the age, and
      the Weight and Body fat pages, where entries are added, changed and deleted. End-to-end on
      iPhone, Android and desktop viewports.
- [x] Entries are saved with the server unreachable and sync later; a change to an entry deleted on
      another device is reported, not re-created.
- [x] Reminders: on or off and every 1–90 days per kind; the pop-up in the middle when the app is
      opened, never during a workout, with "Add entry" and "Skip".
- [x] Units, English and Dutch; axe in both themes; the screens fit 320 px.
- [x] The owner checks it in "Vektor test" on the iPhone: passed (2026-11-26).

#### 11a-2. When a reminder asks, and the pages' layout
Design: `docs/superpowers/specs/2026-11-27-future-11a2-reminder-timing-design.md`. Plan:
`docs/superpowers/plans/2026-11-27-future-11a2-reminder-timing.md`.

Approved by the owner on 2026-11-27: each kind's reminder asks when the app is opened (the default), when
it is opened in the morning (before 12:00), as a started workout opens, or on Home after finishing one;
every 1–90 days or every week on a weekday. Skip waits a whole interval; a moment that doesn't come
leaves the reminder due. Weighing right after a workout reads lower (behind an i, Sawka et al. 2007).

The Weight and Body fat pages (the owner, 2026-11-27): the add button at the bottom, like "Start
workout" on Home; the reminder at the top, a collapsed row with a summary, opened only to change it;
the history below it, its newest entries first and the rest behind a button (the order swapped after
the owner's check, 2026-11-27).

Done when:
- [x] The four moments and weekly, end-to-end on iPhone, Android and desktop viewports; the settings
      kept by devices with a copy from before them.
- [x] The owner checks the timings in "Vektor test" on the iPhone: passed (2026-11-27).
- [x] The pages' layout; units, English and Dutch; axe in both themes; 320 px.
- [x] The owner checks the layout in "Vektor test" on the iPhone: passed (2026-11-27), then the
      reminder moved above the history and checked again: passed (2026-11-27).

#### 11b. Charts
Built in two steps, each with its own check in "Vektor test" (the owner, 2026-11-27): **11b-1**, the
exercise load (bodyweight and the share) and the records' 1RM using it, and **11b-2**, the charts.

11b-1 design: `docs/superpowers/specs/2026-11-27-future-11b1-exercise-load-design.md`. Plan:
`docs/superpowers/plans/2026-11-27-future-11b1-exercise-load.md`. Decided 2026-11-27: the share is the
user's, saved per user and exercise apart from the exercise (the knowledge base will make exercises
read-only knowledge for every user); it is edited in a list in the body profile and in the exercise
itself, both the same value. In 11b-2 the effort measure is RIR first (the owner), RPE only when chosen
in Settings.

11b-1 done when:
- [x] An exercise's load is Weights or Bodyweight with the user's share (1–100 %): the study's row,
      calculated from a measured regular push-up, measured on a scale, or typed; set on the Bodyweight
      exercises page of the body profile and in the exercise's edit dialog, the same value.
- [x] The records' estimated 1RM of a Bodyweight exercise counts share × the weigh-in closest to the
      workout (within 30 days) + added weight; saved offline and synced.
- [x] Sources checked against the full papers and registered (Wurm et al. 2010 for push-ups, the same
      data as Ebben et al. 2011; Sánchez-Moreno et al. 2017; Helms et al. 2014; Iraki et al. 2019).
      Chin-ups get no study value (the pull-up paper used an overhand grip).
- [x] Units, English and Dutch; axe in both themes; 320 px; end-to-end on iPhone, Android and desktop.
- [x] The owner checks it in "Vektor test" on the iPhone: passed (2026-11-27), the sources above with it.

Approved by the owner on 2026-11-26:
- A chart plots up to 3 data sets (the owner); each is an exercise and a measure.
- **Measures:** estimated 1RM (the default; Brzycki, sets of up to 10 reps, as the records), heaviest
  weight, most reps (bodyweight exercises), volume of that exercise, effort (the average of its sets
  that have one, as RIR or RPE by the setting), bodyweight and body fat % (points are the entries), and
  strength relative to bodyweight: estimated 1RM ÷ bodyweight, shown as "1.25 × bodyweight" (behind an
  i, citing Suchomel, Nimphius & Stone 2016). Not offered before the first weigh-in.
- **Which weigh-in a workout uses** (the owner, 2026-11-26, option B): the one closest to the workout's
  day, at most 30 days before or after it. Without one, that workout has no relative-strength point and
  its bodyweight sets no 1RM: a gap in the chart, explained behind the i; a weigh-in added on a past
  date fills it. The tapped point says which weigh-in it used. The 30 days rest on the recommended
  rates of change, 0.5–1 % of bodyweight a week when losing (Helms et al. 2014) and 0.25–0.5 % when
  gaining (Iraki et al. 2019), so at most about 2–4 % off; both are checked and registered before
  they are shown.
- **Bodyweight exercises** (approved 2026-11-26): an exercise can be marked as one. For pull-ups,
  chin-ups and dips the load is bodyweight + added weight, used by the estimated 1RM, heaviest weight and
  relative strength. Volume and badges stay as they are (a separate decision). The knowledge base sets
  the mark later.
- **Partial bodyweight** (approved 2026-11-26): an exercise's load is Weights (the default) or Bodyweight
  with a share of 1–100 %; load = share × bodyweight (the workout's weigh-in, as above) + added
  weight. The share is a cited starting value (push-ups: Ebben et al. 2011, regular 64 %, feet
  raised 30 cm 70 %, 60 cm 74 %, hands raised 30 cm 55 %, knees 49 %; pull-ups and chin-ups 100 %,
  Sánchez-Moreno et al. 2017), measured with a bathroom scale under the hands (reading ÷ latest
  weigh-in, explained behind an i), or typed. Every figure is checked against the full paper first;
  one that can't be confirmed (dips) gets no starting value. The estimated 1RM, heaviest weight,
  relative strength and the records' 1RM use this load; the records' heaviest set, volume and badges
  don't. Sets over 10 reps give no 1RM (Reynolds et al. 2006). Without a weigh-in there's no 1RM for
  these exercises. A variant (knees) is its own exercise. A change of share is not dated: one share per
  exercise applies to all its workouts, and the dialog says so and that a variant is its own exercise
  (approved 2026-11-26).
- **Push-up variants calculated** (approved 2026-11-26): a variant's share can be estimated from the
  user's measured regular push-up, scaled by the study's values (regular share × variant ÷ regular, from
  Ebben et al. 2011); an estimate of ours on a cited table, and said so behind the i. The share dialog
  offers the study's value, the calculated one when a regular push-up is measured, and measuring it
  directly (the most accurate, and said so).
- One point per workout; tapping a point shows its date and value. Above the chart, the change over the
  period in plain numbers.
- **Periods:** 1 month, 3 months, 6 months, 1 year, all time, and a custom start and end date (the
  owner).
- **Saved charts** (option B): a list of the owner's own charts, named, renamed, reordered and deleted,
  as many as wanted; the first three on Progress. Kept on the server per user and made offline too.
- Data sets of different units (the owner): at most two units in a chart, one axis left and one right,
  each labelled; lines told apart by colour, line style and a legend; a third unit is refused.
- Drawn as SVG with Visx (the owner), so the charts take the design tokens and pass the accessibility
  checks. The tapped point's date and value are in a fixed line above the chart, not a floating box.

#### 11c. Volume and badges with bodyweight
After 11b-2 (the owner, 2026-11-27). Volume, and the badges that build on it, count share × bodyweight
+ added weight for Bodyweight exercises, as the 1RM does from 11b-1; logged sets stay the added weight.
To settle in its design: a source for counting body mass in volume (McBride et al. 2009, cited now, is
reps × external load); a set without a weigh-in within 30 days; past volumes changing with a share or a
weigh-in added later; and what happens to a badge tier already earned whose date moves or that is no
longer reached. "Stronger" badges of bodyweight exercises may count the load instead of reps.

### 12. Knowledge base
Exercise library with filtering and sorting. Each exercise has: name and synonyms; primary and
secondary muscle groups; equipment; form explanation; tips and warnings; variations (e.g. a
resistance band for pull-ups); related alternatives for the same or similar muscles, which open
that exercise; a drawing of each exercise, shown on the workout session screen (item 6). Every
fact must come from reputable, scientific sources and carry a citation. It
replaces the hand-added version 1 exercises, which may then be deleted. The owner starts using
the app once this exists. Before accounts (the owner, 2026-11-27). When a hand-added exercise
is replaced by a library one, what is the user's own about it (its workouts, favourite and bodyweight
share) moves to the library exercise.

### 12b. Strength standards
Compare the user's lifts with strength standards, using the body profile (item 11a) and the exercises'
identity from the knowledge base (item 12), with cited sources. Asked for by the owner on 2026-11-26, for
when the knowledge base supports it. Hidden while the sex is not stated.

### 13. Accounts
Multiple users, email + password login, persistent login. Still reachable only over Tailscale
until the owner says otherwise. Signing out must clear the device's saved data and outbox
(IndexedDB database `vektor`, from offline saving). Every table already has `user_id`, and
settings and favourites are per user, so nothing before this item waits for it. After the knowledge base (the owner, 2026-11-27). Public access
(item 15) needs it.

### 14. Badge designs
Design the badges of item 10: a logo for every badge and each of its tiers, in place of the temporary
placeholder (the owner, 2026-11-25). After the knowledge base (item 12).

### 15. Public access
Make the app publicly reachable on the owner's own domain (not via Cloudflare Tunnel). Separate
decision later; Tailscale only until then.

### 16. Improve backups
Look into and improve backup capabilities beyond storing them on this PC: off-machine or
off-site copies, encryption, automated restore tests. (Version 1 keeps 14 days of daily backups
in `D:\vektor-backup` and checks restores in CI.)

### 17. Reach the tailnet address from this PC
This PC can't open `https://vektor.<tailnet>.ts.net`: Windows refuses the outgoing connection
to the node before it leaves the machine. Other devices (the iPhone) are not affected; on this
PC the app is at http://127.0.0.1:3080. Cause unknown. Not the `codex_sandbox_offline_block_*`
firewall rules, which apply only to the separate `CodexSandboxOffline` account.
