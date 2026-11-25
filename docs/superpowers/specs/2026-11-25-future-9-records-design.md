# Future 9 — Progress tab: personal records and favourites (design)

Date: 2026-11-25. Source: PLAN.md, Future 9 (marked _owner_). The owner does not review steps
(CLAUDE.md), so the calls marked _builder's call_ are the builder's and are listed in the change log
for the owner to correct. The owner checks the result in "Vektor test".

## Intent

What is the best I ever did? The few exercises the owner cares about answer that on Progress; a page
has it for every exercise. Badges (item 10) and charts (item 11) build on the same data.

## Goals

1. **Progress** shows the records of up to 3 favourited exercises (_owner_; 5 until 2026-11-25).
2. They are subtly pressable and open all records (_owner_), where exercises are favourited and
   unfavourited (_owner_).
3. Works offline and counts changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Announcing a new record during a workout; a record's history; charts (item 11); badges (item 10).
- Records per number of reps, of volume or of a whole workout.
- Favouriting an exercise without a record.

## Anti-goals

- A record that can't be found in History (every record has its date).
- A record of a set that was deleted or changed since.
- An estimate that looks like something that was lifted.

## Approaches considered

**Where the records come from**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The workouts' rows also say what was lifted: per exercise, each weight × reps once. The device works the records out | Exact with any offline change, also when a record is edited away; one rule, in one place; item 11 can use it. The rows double, to about 180 kB a year | **Chosen** |
| B | The server sends each exercise's records | Small, but when a record is deleted offline the one before it isn't known | Rejected |
| C | Whole workouts | No new data, but every set with ids and effort on every load | Rejected |

**Where the favourites are kept**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A table, one row per user and exercise; a change is one exercise on or off | The database keeps them real (a deleted exercise's goes with it), and two devices' changes merge. One additive migration | **Chosen** |
| B | A list in the settings | No table, but the last device to change it overwrites the other's, and it can name an exercise that is gone | Rejected |

## Design

### Records (`src/client/features/records/records.ts`, pure)

Of completed workouts, as History and the totals; one in progress counts once it is finished. A set of
0 reps doesn't count. Per exercise (all _builder's call_):

- **Heaviest set:** the most weight, then the most reps at that weight.
- **Estimated 1RM:** the highest of weight ÷ (1.0278 − 0.0278 × reps) (Brzycki 1993, JOPERD
  64(1):88–90), over sets of 1–10 reps only (Reynolds et al. 2006, J Strength Cond Res 20(3):584–592:
  no more than 10 reps should be used). One rep is the weight itself. Both papers are of reps to
  failure: from another set the estimate is too low, never too high. Logged effort isn't added to it:
  neither paper covers that. An exercise that was also done with bodyweight alone has none: its whole
  load isn't known.
- **Bodyweight:** the most reps in a set without added weight, when there is one.

A record equalled later keeps its first date. The date is the workout's own, as in History.

### API and data

- `GET /api/workouts/rows`: each row also has `lifts: { exerciseId, sets: [weightKg, reps][] }[]`, one
  entry per exercise of the workout that has sets, in order; its sets without 0 reps, each weight × reps
  once, lightest first. A row saved on the device by an earlier version has none: until the server
  answers, the records aren't known.
- Table `favourite_exercises` (`user_id`, `exercise_id`, primary key both; deleted with either).
- `PUT` and `DELETE /api/exercises/:id/favourite` (204, repeatable). A fourth: 409
  `too_many_favourites`. `GET /api/exercises` says `favourite`.
- On the device a change is one op, `setFavourite`, laid over the exercise list and synced like the
  others; offline too. A favourite refused by the server (three were chosen on another device) is
  reported as any refused change.
- Rollback: the version before ignores the table and the new field.

### Progress

```
Progress
-------------------------------------------
TOTALS · ALL TIME                         >
…
-------------------------------------------
PERSONAL RECORDS                          >
100 kg × 5     15 reps        140 kg × 3
Bench press    Pull-up        Squat
22 Nov         20 Nov         18 Nov
-------------------------------------------
```

- Beside each other, as the totals, in one row of at most three, each centred in its column (the owner,
  2026-11-25, after their checks; proposed from rendered options of three, four and five).
- The section is one link to the records, as the totals are. The favourites are by name.
- The record shown is the heaviest set, or else the bodyweight one (_builder's call_).
- No favourites: "Choose up to 3 exercises to show here." A favourite without a record (its workouts
  are gone): "–".
- With no completed workout at all the empty state covers both.

### Personal records (`/records`)

```
< Progress
Personal records
-------------------------------------------
HEAVIEST SET      EST. 1RM (i)          2/3
-------------------------------------------
Bench press
100 kg × 5        112.5 kg                ★
22 Nov            14 Oct
-------------------------------------------
Pull-up
10 kg × 5         –
20 Nov                                    ☆
15 reps
20 Nov · bodyweight
-------------------------------------------
```

- Not in the navigation; the Progress tab stays the active one.
- Every exercise with a record, by name, and favourites without one. Favouriting doesn't move a row
  (_builder's call_): nothing jumps from under the finger.
- **Star:** in the middle of its row's height (the owner), 44 px, spoken "Favourite Bench press", pressed or not; filled violet when on. With three
  chosen, another star opens a dialog that says so (_builder's call_). That dialog, like every other, is
  in the middle of the screen (the owner; see Dialog in the design record).
- The date has a year when it isn't this one. The estimate is rounded to 0.1, except from one rep.
- Nothing yet: an empty state. Not loaded: one sentence. Nothing is orange.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, fits 320 px, the
explanation behind an i with its sources, no new dependency, one additive migration.

## Left to the builder

File layout and component splits; exact copy.
