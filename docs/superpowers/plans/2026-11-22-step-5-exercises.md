# Step 5 — Exercises Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add, rename and delete exercises through the API and the Exercises screen; names are
unique per user ignoring case; an exercise used in a workout cannot be deleted.

**Architecture:** Zod schemas in `src/shared/exercises.ts` are used by both sides. The service
(`src/server/features/exercises/service.ts`) takes a `Db` and a `userId` and returns results or
throws a typed `ApiProblem`; routes map problems to the shared error shape. A middleware resolves
every request to `OWNER_USER_ID` (accounts later). The client screen lives in
`src/client/features/exercises/` and uses TanStack Query; IDs come from `crypto.randomUUID()`.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 7, 8, 9); DESIGN.md.

## Global Constraints

- Names are trimmed; 1–80 characters; unique per user, case-insensitive.
- Creates are idempotent: repeating `POST` with the same `id` returns the existing exercise (200),
  a new one returns 201.
- Error codes: `invalid_input` (400), `not_found` (404), `name_taken` (409), `exercise_in_use`
  (409). Messages are for logs; the UI shows its own i18n text per code.
- Saving is disabled while the connection is not `ok` (step 4's notice explains why).
- Every user-facing string through i18n; DESIGN.md for every visual.

## API

- `GET /api/exercises` → `200 { exercises: Exercise[] }`, sorted by name ignoring case, archived
  excluded.
- `POST /api/exercises` `{ id, name }` → `201 Exercise` | `200 Exercise` (same id again).
- `PATCH /api/exercises/:id` `{ name }` → `200 Exercise`.
- `DELETE /api/exercises/:id` → `204`.
- `Exercise = { id, name, createdAt, updatedAt }` (ISO strings).

## Review Focus

1. Renaming to the same name in different case ("bench press" → "Bench Press") is allowed.
2. A name of only spaces is rejected; surrounding spaces are trimmed before the uniqueness check.
3. Another user's exercise is invisible: rename/delete answer 404, not 409 or 204.
4. A malformed id in the path answers 400 `invalid_input`, never 500.
5. A repeated create with the same id but a different name returns the original, unchanged.

## Tasks

1. **Schemas + service (TDD, PGlite):** list, create (new, idempotent, name taken, trimmed),
   rename (ok, same name other case, taken, not found, other user), delete (ok, not found, in
   use, other user).
2. **Routes (TDD):** status codes and bodies above; invalid JSON and invalid ids → 400.
3. **Screen:** add field + button at the top; list rows (name, chevron); tapping a row opens an
   Edit dialog (name field, Save, Delete → confirm dialog); errors shown inline per code; empty
   state; saving disabled offline.
4. **E2E:** add, reload, still there; duplicate in other case rejected with a message; rename;
   delete with confirmation; axe on the list with content and with the dialog open.
