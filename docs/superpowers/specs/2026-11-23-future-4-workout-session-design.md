# Future 4 — Workout session: last time, and editing (design)

Date: 2026-11-23. Source: PLAN.md, Future 4. The owner does not review steps (CLAUDE.md), so the
calls marked *builder's call* are the builder's and are listed in the change log for the owner
to correct.

## Intent

In the gym, the question before every first set is "what did I do last time?". Today the screen
starts at 0 kg × 8 and the answer is somewhere in the history. This item answers it on the open
exercise and starts the steppers there. It also removes two dead ends: the exercise order is
fixed once added, and a finished workout can lose exercises but not gain them.

## Goals

1. **Last time:** the open exercise shows the sets (weight, reps, effort) of the most recent
   completed workout with that exercise, and its date. The first set is pre-filled from them.
2. **Effort unit:** every effort shown follows the setting (RIR or RPE). The existing screens
   already do (Future 2); the new ones must too.
3. **Rearranging:** reorder the exercises of a workout, in progress or finished.
4. **Editing a finished workout:** add an exercise to it.
5. All of it works offline and syncs later, like every other change.

## Non-goals

- Last time per set position or per routine (planned workouts, item 6), a full per-exercise
  history, or records (item 9).
- Reordering sets, or moving a set to another exercise.
- Editing a finished workout's times.

## Anti-goals

- Numbers that change under the thumb: once a value is touched, nothing overwrites it.
- A reorder that gets refused because another device added or removed an exercise.
- A "first time" claim when the device simply doesn't know (offline, not loaded).

## Approaches considered

**Where last time comes from**

| | Approach | Trade-off | |
|---|---|---|---|
| A | One query, `GET /api/workouts/last-times`: the latest completed sets of **every** exercise, kept on the device and overlaid with unsynced changes | One small row per exercise; works offline for any exercise, also one added offline | **Chosen** |
| B | One request per exercise when it opens | Smaller answers, but an exercise not opened before has nothing offline, in the gym, where it matters | Rejected |
| C | Work it out from the workouts cached on the device | No API, but only the 20 most recent workouts are cached: rarer exercises show nothing | Rejected |

**How an order is saved**

| | Approach | Trade-off | |
|---|---|---|---|
| A | The whole order: `PUT /api/workouts/:id/exercise-order { ids }` | An assignment: repeating it is harmless, one change per reorder, easy to overlay | **Chosen** |
| B | One exercise to a position | Smaller, but replayed after other changes it lands somewhere else | Rejected |
| C | Fractional positions | No renumbering, but precision upkeep for lists of ~8 | Rejected |

**How it is reordered**

| | Approach | Trade-off | |
|---|---|---|---|
| A | A dialog with up and down buttons per exercise, then Save | 44 px targets, keyboard and screen reader as they are, no dependency; more taps for long moves | **Chosen** |
| B | Drag handles | Quicker for long moves, but WCAG 2.2 (2.5.7) asks for buttons as well, it fights scrolling on a phone, and needs a library or much code | Rejected for now |
| C | Up and down icons in the open exercise's head | No dialog, but three 44 px icons leave little room for the name on an iPhone | Rejected |

## Design

### Last time

- **Data:** per exercise of the user, the completed workout with the newest `started_at` (then
  id) in which it has at least one set: `{ exerciseId, workoutId, startedAt, timezone, sets:
  [{ weightKg, reps, rir }] }`. Sets are in order; when the exercise appears twice in that
  workout, its sets are joined in workout order.
- **API:** `GET /api/workouts/last-times` → `{ lastTimes: [...] }`.
- **Client:** query key `['workouts', 'last-times']`, so it is refetched after each sync and
  saved for offline use. The Workouts screen loads it too, before the connection goes.
- **Overlay:** workouts this device has unsynced changes to are taken from the device instead of
  the server's answer: one finished offline counts, a deleted one no longer does. If that leaves
  an exercise without one, it shows nothing until the next sync (*builder's call*).
- **Which one counts for a workout:** the entry must be from another workout that started before
  it. So editing an old workout never presents newer numbers as its "last time".
- **Shown** in the open exercise, between its name and the cells: the label "Last time" with the
  workout's date ("Sat 15 Nov") and a wrapping line of sets, "80 × 8 RIR 2". Effort is left out
  where it wasn't recorded. Nothing is shown when there is no last time.
- **Pre-fill:** the first set starts with the weight, reps and effort of last time's **first**
  set (*builder's call:* effort too, as every later set already copies it). Later sets keep
  copying the previous set of this workout. Without a last time: 0 kg × 8, no effort, as now.
- If last time arrives while the first set is untouched, it fills in; a touched set keeps its
  values.

### Reordering

- `PUT /api/workouts/:id/exercise-order` with `{ ids }` (unique UUIDs, 1–200). Rule, shared by
  server and overlay (`applyOrder`): the named exercises take their new order **within the
  places they hold together**; exercises not named keep their place; unknown ids are ignored.
  Positions become 0…n−1. Answers the workout. Unknown or other user's workout: 404.
- New op `orderExercises { workoutId, workoutExerciseIds }`.
- UI: a "Reorder exercises" row under "Add exercise" when there are two or more exercises, on the
  session and the detail screen. Its dialog lists the exercises with their letters and a 44 px up
  and down button each; Cancel and Save. A move is announced ("Squat: 2 of 3") and focus stays on
  the exercise being moved. Saving an unchanged order does nothing.
- The open exercise stays open after a reorder.

### Editing a finished workout

- The detail screen gets the same "Add exercise" row and picker.
- *Builder's call:* it can also **add sets**. Without it, an exercise added afterwards could never
  hold one. Each exercise's grid ends with an "Add set" cell; its dialog has the three steppers,
  pre-filled like the session's, Cancel and Add. Adding an exercise opens that dialog at once.
- The server already accepts both for finished workouts; tests pin that down.

## Constraints

English and Dutch strings, touch targets ≥ 44 px, WCAG 2.2 AA in both themes, no new dependency,
no migration (positions exist).

## Left to the builder

File layout and component splits; exact copy.
