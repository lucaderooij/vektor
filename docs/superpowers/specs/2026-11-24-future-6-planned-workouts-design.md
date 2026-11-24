# Future 6 — Workout session: planned workouts (design)

Date: 2026-11-24. Source: PLAN.md, Future 6; the layout in PRODUCT.md ("Workout Screen Layout",
owner, 2026-11-22). The owner does not review steps (CLAUDE.md), so the calls marked *builder's
call* are the builder's and are listed in the change log for the owner to correct.

## Intent

A routine says what to do; in the gym the app should simply present it. Starting from a routine
puts every planned exercise on the screen, opens the first, and starts each set from the plan, so
logging a set that went as planned is one tap.

## Goals

1. **Start a workout from a routine**, on its screen and from Workouts.
2. **The session lists all planned exercises** (name, planned sets, weight, reps), with a subtle
   progress bar at the top: one segment per planned exercise, filling per planned set.
3. **The open exercise shows its planned sets**, clearly not done, and each set starts from the
   plan and from last time, adjustable with the steppers.
4. All of it works offline and syncs later; English and Dutch; units and effort follow the
   settings.

## Non-goals

- Drawings (item 13). The Home tab, "today's workout" and planned volume (item 7).
- Moving a planned day when a workout was missed: any routine can be started on any day.
- Changing the plan during a workout, or writing today's values back to the routine.
- Last time per routine: last time stays per exercise (item 4).
- Showing planned sets on a finished workout.

## Anti-goals

- A workout whose plan changes because its routine was edited or deleted.
- A start that is refused because the routine was deleted on another device.
- A planned set that looks done.
- The screen moving by itself: no exercise opens or closes without a tap.

## Approaches considered

**Where a workout's plan lives**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A copy in the workout, made when it starts | The plan stays what it was, also after the routine changes or is gone; item 7 can compare planned and completed. One more table | **Chosen** |
| B | A link to the routine, read live | No copy, but editing a routine rewrites the plan of past workouts, and deleting it loses them | Rejected |
| C | Only on the device that started it | No server change, but gone on another device and after a reinstall | Rejected |

**How a planned start is saved**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The existing changes, with more in them: start (with the routine), then one "add exercise" with its planned sets each | Sync's rules keep working: an exercise created offline that turns out to exist, a workout already in progress elsewhere; one refused exercise doesn't lose the others | **Chosen** |
| B | One change holding the whole plan | One request, but every one of those rules needs a second version | Rejected |
| C | Only the routine's id; the server copies its plan | Smallest, but the plan could differ from what was on the screen, and a routine deleted meanwhile has none | Rejected |

**After an exercise's last planned set**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The next exercise opens by itself | One tap less, but the page moves under the thumb, and a second tap on Log set lands in another exercise | Rejected |
| B | It stays open; the steppers make way for "Next: Squat" | One tap per exercise; nothing opens by itself, and a set can be checked or added first | **Chosen** |

## Design

### Data (migration `0005`, additive)

- `workouts`: `routine_id` uuid null, `routine_name` text null (1–80). The name is the routine's
  when the workout started. `(routine_id, user_id)` refers to `routines`, and deleting the routine
  clears only `routine_id`. A routine id needs a name (check).
- `planned_sets`: id, user_id, workout_exercise_id (cascade, composite ownership key), position,
  weight_kg null, reps ≥ 1, rpe null, timestamps; as `routine_sets`.

### API

- `POST /api/workouts` accepts `routine: { id, name }`. A routine that doesn't exist (any more) or
  isn't the user's: the workout starts, with the name and without the id.
- `POST /api/workouts/:id/exercises` accepts `plannedSets` (the routine's list: 1–30). A planned set
  id used elsewhere: `id_conflict`, and nothing is added.
- A workout answers `routine: { id|null, name } | null`, its exercises `plannedSets` (empty without
  a plan), a history row `routineName` (null without one).
- **History counts exercises that have sets** (*builder's call*): a planned exercise nobody did isn't
  one that was done. Free-form workouts count the same way.

All new fields are optional in what the app reads, so saved data from before this version, and the
previous server after a rollback, read as "no plan".

### Starting

- **Routine screen:** "Start workout" (the screen's primary action) under the title, when the
  routine has exercises. While a workout is in progress it is "Resume workout" with "In progress
  since 16:04", as on Workouts.
- **Workouts:** under Start workout, "Start from a routine" (secondary) when there is a routine with
  exercises. Its dialog lists them, those planned for today first and marked "today"; tapping one
  starts it.
- Start saves the workout and its exercises with their planned sets (new ids), in the routine's
  order.

### The session

```
Push day                               42 min
[======][===   ][      ][      ]               <- progress, one segment per planned exercise
---------------------------------------------
[A] Bench press                          (v)
    3 sets · top 80 × 8
+-------------------------------------------+
| [B] Overhead press               (trash)  |
| LAST TIME                     SAT 21 NOV  |
| 40 × 10 RIR 2   40 × 9 RIR 1              |
| +--------++--------++ - - - -+            |
| | SET 1  || NOW    || SET 3  |            |
| | 42.5×8 || 42.5×8 || 42.5×8 |            |
| | RIR 2  || Set 2  || RIR 2  |            |
| +--------++--------++ - - - -+            |
| [ kg ] [ reps ] [ RIR ]                   |
| [            Log set 2            ]       |
+-------------------------------------------+
[C] Lateral raise
    3 sets planned · 8 × 15
[+] Add exercise
```

- **Title:** the routine's name (free-form: "Workout").
- **Progress bar:** equal segments, orange fill by logged ÷ planned sets, at most full. An exercise
  added without a plan has no segment; without any plan there is no bar. It scrolls with the page.
  Spoken: "Planned sets: 4 of 12".
- **Open:** the exercise tapped, else the first whose planned sets aren't all logged, else the last
  (free-form: the most recently added, as before). Logging never changes which one is open.
- **Collapsed rows:** nothing logged: "3 sets planned · 80 × 8"; differing sets in order, equal
  neighbours once ("60 × 10, 70 × 8"); over at most two lines.
  Started: "2 of 3 sets · top 80 × 8". The tick appears when all planned sets are logged; an
  exercise without a plan keeps its tick from the first set.
- **Cells:** logged, Now, then the remaining planned sets as planned cells (Mist, dashed), not
  tappable. The n-th logged set answers the n-th planned set.
- **Prefill of set n** (also in the Add set dialog of a finished workout):
  1. What the plan says: reps always, weight and effort where planned.
  2. What it left open: last time's same set (or its last one when there were fewer). *Builder's
     call:* once today's value for an open set differs from last time's, the next open ones copy
     today's instead, so a changed weight carries on and a ramp is still followed.
  3. Else 0 kg and no effort.
  4. A set beyond the plan copies the set before it, as in a free-form workout.

  Upcoming cells and collapsed rows show the same weight and reps ("8 reps" while the weight isn't
  known), and effort only where it was planned. A touched draft is never overwritten.
- **All planned sets logged:** no Now cell and no steppers. An "Add set" cell brings them back for
  one more set. In place of Log set: "Next: {name}", the next exercise after this one with planned
  sets left (then from the top); it opens it and moves focus to its name. When there is none left,
  Finish workout below becomes the primary action. The page is shorter then, so Finish can come to
  lie under the thumb that tapped Log set: for half a second it lets taps go.
- Adding, removing and reordering exercises stay possible. Finishing with planned sets left is
  allowed without a question (*builder's call*).

### History

A finished workout shows its routine's name: in the row after the date ("Tue 24 Nov · Push day"),
and under the title of its screen.

### Sync

`startWorkout` gets `routine?`, `addWorkoutExercise` gets `plannedSets?`; overlays apply both. When a
workout turns out to be in progress on the server, the planned exercises are added to that one (the
existing rule), so nothing logged is lost.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, no new dependency,
additive migration (the previous version keeps running on it, so a rollback loses nothing).

## Left to the builder

File layout and component splits; exact copy.
