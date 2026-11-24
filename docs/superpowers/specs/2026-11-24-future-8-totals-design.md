# Future 8 — Progress tab: totals (design)

Date: 2026-11-24. Source: PLAN.md, Future 8. The owner does not review steps (CLAUDE.md), so the
calls marked *builder's call* are the builder's and are listed in the change log for the owner to
correct. The owner checks the result in "Vektor test".

## Intent

A Progress tab that says how much was trained: the first part of it, on which personal records
(item 9), badges (item 10) and charts (item 11) follow.

## Goals

1. A **Progress tab**.
2. **Totals:** time spent, completed workouts, completed volume.
3. Works offline and counts changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Personal records, badges, charts (items 9–11), and totals per exercise.
- Comparing with an earlier period or with a plan: Home has this week's plan.
- Correcting a workout's start or end time. A workout that was finished late counts its whole time,
  as History shows it.

## Anti-goals

- A number that can't be checked against History.
- A total that silently leaves workouts out.

## Approaches considered

**Where the totals come from**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The server sends a short row per completed workout (times, timezone, volume); the device adds them up | A workout finished, edited or deleted offline counts exactly; any period by the user's clock; items 9–11 can use the rows. About 190 bytes per workout, 40 kB a year | **Chosen** |
| B | The server adds up | Smallest answer, but an offline change can't be applied: the device doesn't know what that workout counted for in the sum | Rejected |
| C | Whole workouts, as Home's week | No new call, but every set ever logged on every load | Rejected |

**Which period**

| | Approach | Trade-off | |
|---|---|---|---|
| A | All time, this year or this month, by a choice | Short screen; three figures at a time | **Chosen** (*builder's call*: the plan names no period, but Future 3 expects periods in progress stats) |
| B | All time only | Simplest, but hardly moves after a while | Rejected |
| C | All three at once | Nine figures before the records and badges to come | Rejected |

The week isn't among them: it is on Home.

**Where the tab goes**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A sixth tab, before Settings, as DESIGN.md plans; tabs as wide as their labels on phones, with smaller labels on narrow ones | Everything stays where it is. Measured: the Dutch tabs need 342 of the iPhone's 402 px | **Chosen** |
| B | Settings moves to a gear in the title row | Five tabs, but moves something the owner uses | Rejected; an option when Knowledge (item 13) needs a seventh tab, which doesn't fit |

## Design

### Rules (`src/client/features/progress/totals.ts`, pure)

- **Time spent** adds up each workout's duration in whole minutes, as History shows it, so the total
  is exactly what History adds up to.
- **Completed workouts:** all of them, free-form too. One in progress counts nowhere yet.
- **Completed volume:** weight × reps over all sets (McBride et al. 2009), as on Home: one shared
  function.
- **A workout's day** is its date in its own timezone, as in History and on Home. This month and this
  year are those of today in the user's timezone (Future 3), and follow the date while the app stays
  open.

### API

`GET /api/workouts/totals` → `{ workouts: { id, startedAt, endedAt, timezone, volumeKg }[] }`: every
completed workout, oldest first. Home and Workouts load it too, so it is on the device before the
tab is opened offline.

On the device a workout changed here counts as it is here; one deleted here doesn't count. Without
the server's rows nothing is shown ("–"): only the workouts finished here would be a wrong total.

### Screen (`/progress`)

```
Progress
-------------------------------------------
TOTALS
[ All time ][   Year   ][   Month   ]

SINCE 22 NOVEMBER 2025
-------------------------------------------
Time                             12 h 20 min
-------------------------------------------
Workouts                                  14
-------------------------------------------
Volume                             84 300 kg
-------------------------------------------
Volume is weight × reps, …
McBride et al. (2009), …
```

- **Choice:** All time (at first), Year, Month. It starts at All time again when the tab is reopened
  (*builder's call*).
- **What it covers**, above the figures: "Since 22 November 2025" (the first workout's day), "2026",
  "November 2026".
- **Figures** as in Home's totals rows, without bars. Thousands are apart by a space. Time is
  "45 min" under an hour, else "12 h 20 min".
- **Nothing completed at all:** "No totals yet" and one sentence, no figures. Nothing in the month or
  year: zeros.
- **Couldn't be loaded:** one line in place of the figures.
- No primary action, so nothing on the screen is orange.

### Navigation

Home, Workouts, Routines, Exercises, Progress, Settings. Under 480 px tabs are as wide as their
labels need (at least 44 px); labels are 12 px from 400 px, 11 px from 340 px, 10 px under it.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, fits 320 px, no new
dependency, no migration (a rollback loses nothing).

## Left to the builder

File layout and component splits; exact copy.
