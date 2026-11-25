# Future 8 — Progress tab: totals (design)

Date: 2026-11-24, changed the same day after the owner used the first version in "Vektor test": the
owner asked for the changes marked *owner* and approved this plan. The calls marked *builder's call*
were shown to the owner in it.

## Intent

A Progress tab that says how much was trained: the first part of it, on which personal records
(item 9), badges (item 10) and charts (item 11) follow. A page of its own answers the same question
for a period the owner chooses.

## Goals

1. A **Progress tab** with four metrics side by side (*owner*): time spent, completed workouts,
   completed volume, and average volume per session (*owner*).
2. A **totals page**, opened by tapping them and not in the navigation bar (*owner*), where the period
   is chosen: all time, this year, this month, the last 30 days (*owner*), or a date range (*owner*).
3. The chosen period is the one Progress shows; a date range never is (*owner*).
4. Works offline and counts changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Personal records, badges, charts (items 9–11), and totals per exercise.
- Comparing with an earlier period or with a plan: Home has this week's plan.
- Correcting a workout's start or end time. A workout that was finished late counts its whole time,
  as History shows it.
- Room for the six tabs' labels: the owner removes the Workouts tab after this (2026-11-24). Until
  then the tests of the Dutch labels under 360 px fail on Linux, so this can't be validated or merged
  before that. They are not loosened.

## Anti-goals

- A number that can't be checked against History (the totals page shows every one exactly).
- A total that silently leaves workouts out.

## Approaches considered

**Where the totals come from**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The server sends a short row per completed workout (times, timezone, volume); the device adds them up | A workout finished, edited or deleted offline counts exactly; any period by the user's clock; items 9–11 can use the rows. About 190 bytes per workout, 40 kB a year | **Chosen** |
| B | The server adds up | Smallest answer, but an offline change can't be applied: the device doesn't know what that workout counted for in the sum | Rejected |
| C | Whole workouts, as Home's week | No new call, but every set ever logged on every load | Rejected |

**Where the chosen period is kept**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A setting per user, changed and synced like the others | The same on every device, offline too; one additive migration | **Chosen** |
| B | On the device | No migration, but differs per device | Rejected |

**Four side by side on a phone** (362 px on the iPhone)

| | Approach | Trade-off | |
|---|---|---|---|
| A | One row; time in whole hours, a volume from 100 000 in thousands (*owner*); two rows of two when it doesn't fit | Horizontal, and exact on the totals page | **Chosen** |
| B | Two rows of two, everything exact | "64 h 45 min" fits, but it isn't a row | Rejected |

## Design

### Rules (`src/client/features/progress/totals.ts`, pure)

- **Time spent** adds up each workout's duration in whole minutes, as History shows it, so the total
  is exactly what History adds up to.
- **Completed workouts:** all of them, free-form too. One in progress counts nowhere yet.
- **Completed volume:** weight × reps over all sets (McBride et al. 2009), as on Home: one shared
  function.
- **Average volume per session:** the volume divided by the completed workouts, those of bodyweight
  only too, so average × workouts is the volume (*builder's call*). "–" without workouts.
- **A workout's day** is its date in its own timezone, as in History and on Home. The periods follow
  today in the user's timezone (Future 3), also while the app stays open. The last 30 days are today
  and the 29 before it. A date range counts both its days.

### API and data

- `GET /api/workouts/totals` → `{ workouts: { id, startedAt, endedAt, timezone, volumeKg }[] }`: every
  completed workout, oldest first. Home and Workouts load it too, so it is on the device before the
  tab is opened offline.
- On the device a workout changed here counts as it is here; one deleted here doesn't count. Without
  the server's rows nothing is shown ("–"): only the workouts finished here would be a wrong total.
- The setting `totalsPeriod` (`all`, `year`, `month`, `days30`; at first `all`) in
  `user_settings.totals_period`, added with that default: the version before ignores it, so a rollback
  loses nothing. Settings cached before it existed read as `all`.

### Progress (`/progress`)

```
Progress
-------------------------------------------
TOTALS · ALL TIME                         >
1 204 h   152        103k kg    678 kg
Time      Workouts   Volume     Avg. volume
-------------------------------------------
Volume is weight × reps, …
```

- The section is one link to the totals page.
- Named by the period: "Totals · All time", "Totals · 2026", "Totals · November 2026", "Totals · Last
  30 days".
- **Time** in whole hours, or minutes under an hour. **Volume** from 100 000 (in the unit shown) in
  thousands, to the nearest: "103k kg", "1 248k kg"; spoken exactly. Home stays exact.
- Nothing completed at all: "No totals yet" and one sentence. Couldn't be loaded: one line.

### Totals page (`/totals`)

```
< Progress
Totals
-------------------------------------------
PERIOD
[ All time ][   Year   ][  Month  ]
[ Last 30 days ][   Date range    ]
FROM              TO                        only with Date range
[ 01-11-2026 ]    [ 24-11-2026 ]

1–24 NOVEMBER 2026
-------------------------------------------
Time                             64 h 45 min
Workouts                                 152
Volume                            103 000 kg
Average volume per session            678 kg
```

- The Progress tab stays the active one.
- **A period** is saved at once, as a setting is.
- **Date range** is never saved. It starts as the period shown, until today, and is gone when the page
  is left; choosing a period leaves it too. An empty date, one outside 2000–2100, or an end before the
  start gives a message, and the figures are "–".
- **What it covers**, above the figures: "Since 22 November 2025", "2026", "November 2026",
  "26 October – 24 November 2026".
- Nothing in the period: zeros, and "–" for the average.
- Nothing on either screen is orange: there is no primary action.

### Navigation

Home, Workouts, Routines, Exercises, Progress, Settings. Under 480 px tabs are as wide as their
labels need (at least 44 px); labels are 12 px from 400 px, 11 px from 340 px, 10 px under it.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, fits 320 px, no new
dependency, one additive migration.

## Left to the builder

File layout and component splits; exact copy.
