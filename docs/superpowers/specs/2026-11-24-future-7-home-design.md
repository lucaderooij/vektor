# Future 7 — Home tab (design)

Date: 2026-11-24. Source: PLAN.md, Future 7. The owner does not review steps (CLAUDE.md), so the
calls marked *builder's call* are the builder's and are listed in the change log for the owner to
correct. The owner checks the result in "Vektor test".

## Intent

Opening Vektor answers three questions at a glance: what is this week, what is today, how far am
I. And it starts today's workout in one tap.

## Goals

1. **Week days at the top**, with planned sessions marked and today highlighted.
2. **Today's workout:** completed, or a quick start for the planned one.
3. **This week:** completed / planned workouts and completed / planned volume.
4. **A quick-start button** that offers the planned workout or a free-form session.
5. All of it works offline and counts changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Other weeks, a calendar, totals over longer periods (item 8), charts (item 11).
- Moving a planned day: a session belongs to its own day. Any routine can still be started on any
  day.
- Opening a day: seven cells on a 320 px screen are narrower than 44 px, so the days are not
  buttons.

## Anti-goals

- A planned session that looks done, or a missed one shown as an alarm.
- A number that can't be checked against History and Routines.
- A volume that silently leaves planned sets out.

## Approaches considered

**Where the week's numbers come from**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The server sends the last days' completed workouts whole; the device counts | A workout finished, edited or deleted offline counts exactly, by the rules every screen uses; the week follows the user's clock. A few kB more | **Chosen** |
| B | The server counts | Smallest answer, but offline changes need a second set of rules, and the server must know the user's "today" | Rejected |
| C | Count from History and the details kept for offline use | No new call, but a detail that isn't on the device is silently left out | Rejected |

**When a planned session counts as done**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A completed workout from that routine on that day | Predictable; a session done a day late leaves its own day open | **Chosen** |
| B | One from that routine that week, whatever the day | Moves sessions: Thursday's, done on Tuesday, would be gone on Thursday while Routines still says "Next: Thu" | Rejected |

**Starting**

| | Approach | Trade-off | |
|---|---|---|---|
| A | Start in today's row, and one button that asks: planned or free-form | Both as the owner listed them; the planned one is one tap | **Chosen** |
| B | Two buttons, planned and free-form | No question, but unclear with two planned sessions today | Rejected |

## Design

### Rules (`src/client/features/home/week.ts`, pure)

- **The week** is Monday to Sunday around today in the user's timezone (Future 3).
- **A workout's day** is its date in its own timezone, as History shows it.
- **A planned session** is a routine with exercises on a day its repeat falls on. The repeat as it is
  now counts for the whole week, also for days before it was set (*builder's call*).
- **Completed workouts** are all of them this week, free-form too, so "4 / 3" is possible
  (*builder's call:* what was trained is never left out).
- **Completed volume** is weight × reps over all their sets. The weight is the added load, so a
  bodyweight set adds 0 (McBride et al. 2009: volume load = repetitions × external load).
- **Planned volume** adds up the planned sessions: of a done one, the plan its workout kept; of the
  others, the routine. A weight left open counts as, in a done session, what was lifted in that set
  (or its last one); else last time's same set (or its last one). Sets whose weight can't be known
  aren't counted, and the widget says how many.
- A workout in progress isn't completed and counts nowhere yet.

### API

`GET /api/workouts/recent?from=<instant>` → `{ workouts: WorkoutDetail[] }`: the completed workouts
started since then, oldest first. The device asks for the last 9 days (a week, and the most two
timezones can differ). One query key, so it is on the device offline and syncs like the rest.

### Screen (`/`, the first tab and the page the app opens on)

```
Home                                TUE 24 NOV
+----++----++----++----++----++----++----+
|MON ||TUE ||WED ||THU ||FRI ||SAT ||SUN |
| 23 || 24 || 25 || 26 || 27 || 28 || 29 |
|(v) ||[ ] ||    ||[ ] ||    ||    ||    |     (v) done   [ ] planned, dashed
+----++----++----++----++----++----++----+
-------------------------------------------
TODAY
-------------------------------------------
Push day                          [ Start ]
5 exercises · 18 sets
-------------------------------------------
THIS WEEK
Workouts                              1 / 3
[==========            ]
Volume                  4 200 / 12 600 kg
[=======               ]
Volume is weight × reps, over all sets…
McBride et al. (2009), …

[            Start workout            ]
```

- **Days:** weekday, date, and at most two marks: the done tick when a workout was completed that
  day, and a small dashed square (a planned cell) while a session planned that day isn't done.
  Today's cell has an Ink border and Ink text. A past open session looks like any other planned one.
  Spoken per day: "Tuesday 24 November, today: Push day, planned".
- **Today:** a row per planned session of today. Done: a tick, and the row opens the workout. In
  progress: "In progress". Else its exercises and sets, and **Start**, which starts it at once (not
  while another workout is in progress). Below them the other workouts completed today. With
  neither: "Nothing planned today." and the next planned session, if any.
- **This week:** a row each for workouts and volume, with a thin bar (orange, at most full). Without
  a plan: only what was completed, and no bar. Volume in whole kg or lb with thin spaces
  ("12 600"), which reads the same in English and Dutch. The figures are "–" while not known.
- **Start workout** (the one primary action): a dialog with today's sessions that aren't done, then
  "Free-form workout", then the other routines. Without any routine it starts a free-form workout at
  once. While a workout is in progress it is "Resume workout", as on Workouts.
- Home loads everything the Workouts screen did for offline use, since it is now the first screen.

### Navigation

Five tabs: Home, Workouts, Routines, Exercises, Settings. "Page not found" leads to Home. Finishing
a workout still leads to Workouts, where it is in History.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, fits 320 px, no new
dependency, no migration (a rollback loses nothing).

## Left to the builder

File layout and component splits; exact copy.
