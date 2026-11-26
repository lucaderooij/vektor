# Future 10 — Progress tab: badges (design)

Date: 2026-11-26. Source: PLAN.md, Future 10 (marked _owner_). The owner chose approach A below on
2026-11-26; the calls marked _builder's call_ are the builder's and are listed in the change log for
the owner to correct. The owner checks the result in "Vektor test".

## Intent

Something to look forward to and to look back on: milestones of the owner's own training, reached by
showing up and by getting stronger. They build on the totals (item 8) and the records (item 9).

## Goals

1. **Progress** shows the 3 most recent badges (_owner_).
2. A **badges page** shows the earned and the still-available badges, each with its logo, name and
   progress (_owner_).
3. A badge has **tiers**, each at a higher amount of the same thing (_owner_).
4. Every badge and tier shows the **same temporary placeholder** for its logo (_owner_; the designs are
   item 14).
5. Works offline and counts changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Badges of named lifts (bench press X, Y, Z kg): the app can't tell which exercise is which until the
  knowledge base (item 13) gives exercises an identity (_owner_, approach A).
- Announcing a badge when it is earned; badge designs (item 14); streaks; sharing.

## Anti-goals

- A badge that can't be traced to a workout in History: every tier has the date of the workout that
  reached it.
- A badge that stays after the workouts that earned it are deleted or changed.
- A claim about training: badges are the owner's own amounts, so they need no citation.

## Approaches considered

**Which badges** (asked; the owner chose A, 2026-11-26)

| | Approach | Trade-off | |
|---|---|---|---|
| A | Badges that don't need to know the exercise: workouts, volume, time, records beaten, and per exercise "stronger than the first time" | Works with hand-typed exercises and keeps working when the knowledge base replaces them; named lifts wait for item 13 | **Chosen** |
| B | A weight badge per exercise with the same kg tiers | Simple, but 100 kg is little on a squat and a lot on a curl | Rejected |
| C | Recognise names such as "bench press" | Breaks with any other spelling or language | Rejected |

**Where badges come from** (_builder's call_)

| | Approach | Trade-off | |
|---|---|---|---|
| A | Worked out on the device from the workouts' rows, as the totals and the records are | No server change or migration; exact with offline changes; a deleted workout takes its badge back | **Chosen** |
| B | Earned badges stored on the server | Keeps a badge after its workout is deleted (an anti-goal), and needs a table and sync | Rejected |

## Design

### Badges (`src/client/features/badges/badges.ts`, pure)

Of completed workouts (the rows, oldest first), as the totals and records. A tier is reached in the
workout whose amount first gets to it; its date is that workout's. All amounts and tiers are
_builder's call_:

| Badge | Amount | Tiers |
|---|---|---|
| Workouts | completed workouts | 1, 10, 25, 50, 100, 250, 500, 1000 |
| Volume | total volume, kg | 10 000, 50 000, 100 000, 250 000, 500 000, 1 000 000, 2 500 000 |
| Time | time trained, hours | 10, 25, 50, 100, 250, 500 |
| Records beaten | workouts × exercises in which an earlier record was beaten | 1, 5, 10, 25, 50, 100, 250 |
| Stronger: _exercise_ | how much more than in the first workout with it | +10 %, +25 %, +50 %, +100 % |

- **Records beaten:** an exercise's heaviest set (more weight, or as much for more reps) or its most
  reps with bodyweight, better than in every earlier workout. The first workout with an exercise sets
  its records and beats none. An exercise counts once per workout.
- **Stronger:** one badge per exercise done in a completed workout. When its first workout had added
  weight, the amount is the heaviest weight since against that workout's heaviest; with bodyweight
  alone, the most reps against that workout's most. Sets of the other kind don't count for it. A tier
  needs the amount to be at least that much more (e.g. 82.5 kg first: +10 % is 90.75 kg).
- Volume tiers are in kg, as stored; in lb they are shown converted (_builder's call_: the same badge
  on every device and setting).

### Progress

```
Progress
-------------------------------------------
TOTALS · ALL TIME                         >
…
-------------------------------------------
PERSONAL RECORDS                          >
…
-------------------------------------------
BADGES                                    >
   ( ◎ )          ( ◎ )          ( ◎ )
 Workouts      Stronger:       Records
               Bench press      beaten
 25 workouts     +10 %            5
   22 Nov        20 Nov         18 Nov
-------------------------------------------
```

- Below the records, as one link to the badges page, like the totals and records.
- The 3 badges whose newest tier is the most recent, newest first; each at its highest tier. One
  workout that reaches several: in the order of the table (_builder's call_).
- None yet: "Your first workout earns your first badge." (_builder's call_; with no completed workout
  the Progress empty state covers everything.)

### Badges page (`/badges`)

```
< Progress
Badges
-------------------------------------------
EARNED · 4
( ◎ )  Workouts                      3 / 8
       25 workouts · 22 Nov
       ━━━━━━━━━━━━━━━━──────────
       37 of 50 workouts
-------------------------------------------
( ◎ )  Stronger: Bench press         1 / 4
       +10 % · 20 Nov
       ━━━━━━━────────────────────
       97.5 of 103.2 kg · from 82.5 kg
-------------------------------------------
TO EARN · 2
( ○ )  Time                          0 / 6
       ━━━━━━━━━━━━━──────────────
       6 of 10 h
-------------------------------------------
```

- Not in the navigation; the Progress tab stays the active one.
- **Earned:** badges with a tier, newest first. **To earn:** the others, in the order of the table, the
  Stronger ones by exercise name (_builder's call_).
- Each row: the placeholder logo (violet when earned, faint when not), the name, tiers reached of all,
  the highest tier and its date, and a bar with the amount towards the next tier. All tiers reached:
  "All tiers" instead of the bar.
- The Stronger rows say what they start from, so no explanation behind an i is needed (_builder's
  call_).
- The date has a year when it isn't this one. Nothing yet: an empty state. Not loaded: one sentence.
  Nothing is orange.

### The placeholder logo

One mark for every badge and tier: a hairline circle with a medal icon (lucide `Award`), violet on
violet-soft when earned, faint on the ground when not. Not spoken.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, fits 320 px, no new
dependency, no server change, no migration.

## Left to the builder

File layout and component splits; exact copy.
