# Step 6 — Logging a workout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Start or resume a workout; add exercises (including creating one inline); log, edit
and delete sets with weight, reps and optional RIR; remove an exercise; finish or discard.

**Architecture:** `src/shared/effort.ts` converts RIR ↔ RPE (RPE = 10 − RIR, Zourdos et al.
2016); `src/shared/workouts.ts` holds the request and response schemas. The workout service in
`src/server/features/workouts/` owns workouts, workout exercises and sets; every query is scoped
to the user. The client adds `/workout` (the active workout) and turns Workouts into
"Start / Resume workout". The screen follows PRODUCT.md's workout-screen rules and DESIGN.md.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 7, 8, 9); PRODUCT.md (Workout Screen Layout); DESIGN.md.

## Global Constraints

- Effort is stored as RPE (1–10, half points) and shown as RIR (0–9, 0.5 steps); RIR is optional.
- Weight 0–999.75 kg (2 decimals, ±2.5 steps); reps 0–999 (±1).
- One in-progress workout per user; starting a second answers 409 `workout_in_progress` with the
  active workout's id.
- Finishing a workout without sets answers 409 `workout_empty`; the screen offers to discard.
- Adding an exercise that is not the user's answers 404 (PLAN.md note: the database cannot check
  this, the service must).
- Creates take client UUIDs and are idempotent; positions are appended (max + 1).
- A new set is pre-filled with the previous set of the same exercise in this workout.
- Only the set being worked on is highlighted ("Now"); finished exercises show a tick; only the
  open exercise is expanded; Add exercise sits at the bottom (free-form).

## API

- `POST /api/workouts` `{ id, startedAt, timezone }` → 201 | 200 (same id) | 409.
- `GET /api/workouts/active` → `{ workout: WorkoutDetail | null }`.
- `GET /api/workouts/:id` → `WorkoutDetail`.
- `PATCH /api/workouts/:id` `{ endedAt }` → `WorkoutDetail` (finish).
- `DELETE /api/workouts/:id` → 204 (discard or delete; cascades).
- `POST /api/workouts/:id/exercises` `{ id, exerciseId }` → 201 | 200 `WorkoutExercise`.
- `DELETE /api/workouts/:id/exercises/:weId` → 204.
- `POST /api/workout-exercises/:weId/sets` `{ id, weightKg, reps, rir }` → 201 | 200 `Set`.
- `PATCH /api/sets/:id` `{ weightKg?, reps?, rir? }` → `Set`. `DELETE /api/sets/:id` → 204.
- `WorkoutDetail = { id, startedAt, endedAt, timezone, exercises: [{ id, exerciseId, name,
  position, sets: [{ id, position, weightKg, reps, rir }] }] }`.

## Review Focus

1. Reloading mid-workout lands back on the same workout with every set.
2. A set's RIR can be cleared (null) and set again; RIR 0 is valid (failure) and not "empty".
3. Two quick taps on Log set create one set, not two (client id + disabled while pending).
4. Removing an exercise removes its sets; the letters re-flow A, B, C.
5. Another user's workout, workout exercise or set answers 404 everywhere.
