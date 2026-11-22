# Step 2 — Database, data model and Docker stack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The v1 data model in PostgreSQL via Drizzle, tested on PGlite, and a Docker Compose stack
(`app` + `db`) that runs migrations on start-up and keeps data across `down` / `up`.

**Architecture:** `src/server/db/schema.ts` defines the tables; `drizzle-kit generate` writes SQL
migrations to `drizzle/`. The app factory takes a `Db` (a Drizzle Postgres database). Production
uses node-postgres; tests use PGlite with the same migrations. `src/server/index.ts` migrates, then
listens. Compose runs `db` (Postgres 18, named volume) and `app` (image built from the repo).
A separate Compose project, `vektor-dev`, runs the development and e2e database on
`127.0.0.1:5433`.

**Tech Stack:** drizzle-orm 0.45.4 · drizzle-kit 0.31.11 · pg 8.23.1 · @electric-sql/pglite 0.5.17 ·
`postgres:18.7-alpine` · `node:24.22.3-alpine`.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 6, 7, 11, 12 step 2).

## Global Constraints

- Every user-owned row has `user_id`; IDs are UUIDs supplied by the client (no DB default needed
  for user-owned tables); every table has `created_at` and `updated_at` (`timestamptz`).
- Owner user id: `00000000-0000-4000-8000-000000000001`, inserted by a migration, exported as
  `OWNER_USER_ID` from `src/shared/owner.ts`.
- Exercise names: unique per user, case-insensitive (`lower(name)`), 1–80 characters.
- `weight_kg numeric(6,2) >= 0`; `reps integer >= 0`; `rpe numeric(3,1)` null, 1–10 in steps of 0.5
  (RIR = 10 − RPE, Zourdos et al. 2016).
- One in-progress workout (`ended_at IS NULL`) per user; `ended_at >= started_at`.
- Deleting a workout cascades to its exercises and sets; deleting an exercise used in a workout is
  refused (`ON DELETE RESTRICT`).
- Secrets only in `.env` (untracked); `.env.example` current. The app publishes only
  `127.0.0.1:3000` (local debugging); the database publishes no port in production.
- `ci/validate.sh` removes every container and image it creates, also on failure (`trap`).

## Review Focus

1. A child row (workout exercise, set) whose `user_id` differs from its parent's must be rejected
   — enforced by composite foreign keys `(parent_id, user_id)`.
2. A second in-progress workout for the same user is rejected; one per user for different users
   is fine.
3. `Bench Press` and `bench press` for the same user collide; the same name for two users does not.
4. Database down → `/api/health` answers 503 JSON, not a crash or a hang.
5. A failing migration stops the container from becoming healthy (process exits non-zero).

Tests for 1–4 live in Tasks 1–2; 5 is the start-up behaviour in Task 3 (`index.ts` exits 1).

---

### Task 1: Schema, migrations, PGlite harness

**Files:** Create `src/server/db/schema.ts`, `src/server/db/types.ts`, `src/server/db/migrate.ts`,
`src/shared/owner.ts`, `drizzle.config.ts`, `drizzle/*` (generated + one custom migration for the
owner row), `src/server/test/db.ts`. Test: `src/server/db/schema.test.ts`.

**Interfaces:**
- Produces: `type Db = PgDatabase<PgQueryResultHKT, typeof schema>` in `db/types.ts`.
- Produces: `createTestDb(): Promise<{ db: Db; close: () => Promise<void> }>` in `test/db.ts`
  (fresh PGlite with all migrations applied).
- Produces: `MIGRATIONS_DIR` (absolute path to `drizzle/`) in `db/migrate.ts`.

- [ ] Failing tests: owner user exists; exercise name collision per user (case-insensitive) but not
  across users; name of 81 characters and empty name rejected; second in-progress workout rejected;
  `ended_at < started_at` rejected; set with weight −1, reps −1, rpe 10.5, rpe 7.25, rpe 0.5
  rejected; rpe 8.5 accepted; child row with a mismatching `user_id` rejected; deleting a workout
  removes its workout exercises and sets; deleting a used exercise fails.
- [ ] Implement schema; `npm run db:generate`; add the owner migration; tests pass.

### Task 2: Database-aware app and health

**Files:** Modify `src/server/app.ts`, `src/server/config.ts`, `src/server/index.ts`,
`src/server/dev.ts`, existing tests. Create `src/server/db/client.ts`.

**Interfaces:**
- `createApp(options: { db: Db; clientDir?: string }): Hono`.
- `loadConfig(env)` adds `databaseUrl: string` (required, `postgres://` or `postgresql://`).
- `createDb(url: string): { db: Db; close(): Promise<void> }` (node-postgres pool) in `db/client.ts`.
- `GET /api/health` → `200 { status: 'ok', database: 'ok' }`, or `503` with error code
  `database_unavailable` when `select 1` fails or takes longer than 2 s.

- [ ] Failing tests: health 200 with PGlite; health 503 after the PGlite instance is closed;
  config requires `DATABASE_URL` and rejects non-Postgres URLs.
- [ ] Implement; `index.ts` runs migrations then serves, exits 1 on migration failure; `dev.ts`
  migrates the dev DB too. Dev reads `.env` via `node --env-file-if-exists=.env`.

### Task 3: Docker image and Compose

**Files:** Create `Dockerfile`, `.dockerignore`, `compose.yaml`, `compose.dev.yaml`,
`docker/dev-db-init/01-e2e.sql`; modify `.env.example`, `README.md`, `playwright.config.ts`.

- [ ] `Dockerfile`: build stage (`npm ci`, `npm run build`), runtime stage with production
  dependencies only, `dist/` and `drizzle/`, `USER node`, `HOST=0.0.0.0`, `PORT=3000`,
  `HEALTHCHECK` calling `/api/health` with Node's `fetch`.
- [ ] `compose.yaml` (project `vektor`): `db` with `pg_isready` healthcheck and volume
  `vektor-db` at `/var/lib/postgresql`; `app` depends on healthy `db`, `restart: unless-stopped`,
  port `127.0.0.1:3000:3000`. Password from `.env` (`POSTGRES_PASSWORD`, required).
- [ ] `compose.dev.yaml` (project `vektor-dev`): `db` only on `127.0.0.1:5433`, volume
  `vektor-dev-db`, init script creating `vektor_e2e`. Playwright passes
  `DATABASE_URL` (default `postgres://vektor:vektor@127.0.0.1:5433/vektor_e2e`, override with
  `E2E_DATABASE_URL`) to the server.
- [ ] Verify: `docker compose up -d --build --wait` → both healthy; `/api/health` → database ok;
  write a row with `psql`, `docker compose down`, `up -d --wait`, row still there. (No write API
  exists until step 5; the API round-trip is re-checked in steps 5 and 7.)

### Task 4: CI

**Files:** Modify `ci/validate.sh`.

- [ ] Start `postgres:18.7-alpine` on the CI daemon with `--network host` listening on 5433
  (databases `vektor_e2e` and `vektor_smoke`); `trap` removes it and the built image on exit.
- [ ] E2E runs against it. Then `docker build`, run the image with `--network host` on port 3100
  against `vektor_smoke`, wait for `/api/health` to report the database ok, remove it.
- [ ] Local `bash ci/validate.sh` passes; branch → Validate → PR → squash-merge.
