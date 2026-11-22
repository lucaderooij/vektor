# Step 7 — History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completed workouts listed by date, newest first, each opening a detail screen where sets
can be edited or deleted, exercises removed, and the workout deleted.

**Architecture:** `GET /api/workouts?status=completed&cursor=` pages completed workouts with a
keyset cursor on (`started_at` desc, `id` desc), 20 per page, each with exercise and set counts.
The detail screen (`/workouts/$workoutId`) reuses `GET /api/workouts/:id`, the set cells and the
edit-set dialog from step 6. All workout queries share the `['workouts']` key prefix, so any
change refreshes the list, the detail and the active workout.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 8, 9); DESIGN.md.

## Global Constraints

- Dates are shown in the workout's own timezone (stored with the workout).
- The in-progress workout is never in the history list.
- Deleting a workout asks for confirmation and cascades; there is no undo.
- Saving is disabled while the connection is not `ok`.

## API

`GET /api/workouts?status=completed[&cursor=…]` →
`{ workouts: [{ id, startedAt, endedAt, timezone, exerciseCount, setCount }], nextCursor }`
(`nextCursor` null on the last page). A malformed cursor or another status answers 400.

## Review Focus

1. Two workouts with the same start time page correctly (the id breaks the tie).
2. Another user's workouts never appear.
3. Deleting the last set of a completed workout keeps the workout listed with 0 sets.
4. The date shown is the workout's local date, even near midnight UTC.
5. After deleting a workout from its detail screen, the list no longer shows it.
