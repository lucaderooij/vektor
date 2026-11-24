# Future 5 — Routine builder tab (design)

Date: 2026-11-24. Source: PLAN.md, Future 5. The owner does not review steps (CLAUDE.md), so the
calls marked *builder's call* are the builder's and are listed in the change log for the owner
to correct.

## Intent

A routine is a workout decided at home instead of in the gym: which exercises, how many sets, at
what weight, reps and effort, and on which days. Everything that plans a workout builds on it:
starting a workout from one (item 6), the week on the Home tab (item 7), planned volume. This item
builds and manages routines; it doesn't start them yet.

## Goals

1. **Create, customise and manage routines:** add, rename, delete; add, remove and reorder their
   exercises.
2. **Planned sets:** each exercise has planned sets with reps, and optionally weight and effort.
3. **Recurring:** not at all, on days of the week, or every n days.
4. All of it works offline and syncs later, like every other change; English and Dutch; units and
   effort follow the settings.

## Non-goals

- Starting a workout from a routine and the planned cells on the workout screen (item 6).
- The week, "today's workout" and planned volume (item 7).
- Multi-week programmes, progression rules, rest times, notes, copying a routine.
- Moving a planned day when a workout is missed: a decision for items 6 and 7.

## Anti-goals

- A change refused on sync because another device changed something else in the same routine.
- Presenting a default as advice: nothing in the builder claims what is good training.

## Approaches considered

**How a plan is stored**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A planned set per row (weight, reps, effort each) | Ramp-ups and back-off sets fit; a uniform plan needs a quick way to change all sets | **Chosen** |
| B | One line per exercise ("3 × 8 at 80 kg") | Shortest to enter, but can't hold differing sets; a later change means a migration | Rejected |

**How a change is saved**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The whole routine on every change | Simplest, but one device overwrites another's unrelated change | Rejected |
| B | One change per thing: the routine's name or schedule, an exercise with its planned sets, the order | Unrelated changes never clash; a planned set list is the smallest thing saved whole | **Chosen** |
| C | One change per planned set, like logged sets | Three more kinds of change for lists of about 4 sets made by one person at home | Rejected |

**Explicit Save or immediate?** Immediate, as everywhere in Vektor: leaving the screen or iOS
closing the app loses nothing.

## Design

### Data (migration `0004`, additive)

| Table | Columns |
|---|---|
| `routines` | id, user_id, name (1–80), schedule_kind `none`/`weekdays`/`interval`, schedule_weekdays int[] (ISO 1 = Monday … 7), schedule_interval_days (1–365), schedule_start date, timestamps; a check keeps exactly the fields of the kind filled |
| `routine_exercises` | id, user_id, routine_id, exercise_id (restrict), position, timestamps |
| `routine_sets` | id, user_id, routine_exercise_id, position, weight_kg null, reps ≥ 1, rpe null, timestamps |

Composite ownership keys as for workouts. Deleting a routine cascades; it never touches workouts.
*Builder's calls:* routine names needn't be unique (so a name is never refused on sync); 1–30
planned sets per exercise (remove the exercise instead of its last set); the same exercise may be
in a routine twice; **weight and effort may be left open**: an open weight will be filled from
last time when training (item 6), which keeps a plan from going stale.

An exercise used in a routine can't be deleted, like one used in a workout.

### Schedule (`src/shared/schedule.ts`, pure)

- `none`; `weekdays { days }` (1–7 distinct ISO weekdays); `interval { everyDays, startDate }`,
  counted from the start date on the calendar, never before it.
- Dates are local dates (`YYYY-MM-DD`) compared as calendar days, so daylight saving can't shift
  them. "Today" is the date now in the user's saved timezone (Future 3), else the device's.
- `occursOn(schedule, date)`, `nextOccurrence(schedule, from)` (today counts).

### API

- `GET /api/routines` → `{ routines: [{ id, name, schedule, exercises: [{ id, exerciseId, name,
  position, sets: [{ id, weightKg|null, reps, rir|null }] }] }] }`: all of them, so they are on the
  device in a gym without signal.
- `POST /api/routines { id, name }` · `PATCH /api/routines/:id { name?, schedule? }` ·
  `DELETE /api/routines/:id`
- `POST /api/routines/:id/exercises { id, exerciseId, sets }` ·
  `PATCH /api/routines/:id/exercises/:reId { sets }` (the whole list) ·
  `DELETE /api/routines/:id/exercises/:reId` · `PUT /api/routines/:id/exercise-order { ids }`
  (`applyOrder`)

Creates are idempotent. Another user's routine, or a routine or exercise that is gone: 404. No
change re-creates something deleted on another device, except a create itself.

### Sync

Ops `createRoutine`, `updateRoutine`, `deleteRoutine`, `addRoutineExercise`, `setPlannedSets`,
`removeRoutineExercise`, `orderRoutineExercises`, laid over the cached list like the others. An
exercise created offline whose name turns out to exist is replaced in routines too. The Workouts
screen loads routines as well, so they are on the device.

### Screens

**Routines tab** (second, after Workouts):

```
Routines                         2 routines
NEW ROUTINE
[ e.g. Push day            ] [ Add ]
-------------------------------------------
Legs                                      >
4 exercises
-------------------------------------------
Push day                                  >
3 exercises · Next: today
```

By name. Adding one opens it. Empty: "No routines yet".

**Routine screen** (`/routines/:id`):

```
< Routines
Push day                        3 exercises
-------------------------------------------
Mon, Thu                                  >
Next: Thu 26 Nov
-------------------------------------------
[A] Bench press                     (trash)
+--------++--------++--------++--------+
| SET 1  || SET 2  || SET 3  ||   +    |
| 80 × 8 || 80 × 8 || 80 × 8 ||  Add   |
| RIR 2  || RIR 2  || RIR 2  ||  set   |
+--------++--------++--------++--------+
[+] Add exercise
[^] Reorder exercises

        Rename routine
        Delete routine
```

- **Planned cells** are muted with a dashed hairline: visibly not done. An open weight shows only
  the reps ("8 reps"); open effort shows nothing.
- **Tap a cell:** dialog with the three steppers; with more than one set a checkbox "Change all N
  sets", ticked when all sets are equal now (a uniform plan changes in one go; a varied one isn't
  flattened by accident). Delete (when more than one), Cancel, Save. The exercise's last time, when
  known, is shown above the steppers for reference.
- **Add set** adds a copy of the last set at once, without a dialog.
- **Add exercise:** the workout's picker (search or create). It starts with 3 sets of 8 reps,
  weight and effort open (*builder's call:* a starting point to change, not advice).
- **Reorder exercises:** the workout's dialog.
- **Repeat dialog:** Doesn't repeat / On days of the week (seven 44 px toggles, at least one) /
  Every few days (a stepper "every n days" and a start date, today by default).
- **Delete** confirms with Cancel focused; workouts stay. Afterwards the Routines tab.
- A missing routine says so and links back.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, no new dependency,
additive migration (the previous version keeps running on it, so a rollback loses nothing).

## Left to the builder

File layout and component splits; exact copy.
