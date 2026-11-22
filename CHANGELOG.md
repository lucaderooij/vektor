# Changelog

One entry per completed step, newest first.

## Step 2 — Database, data model and Docker stack (2026-11-22)

**What changed**
- The version 1 data model in PostgreSQL 18 through Drizzle: `users`, `exercises`, `workouts`,
  `workout_exercises` and `sets`. IDs are UUIDs chosen by the client, and every table has
  `created_at` and `updated_at`. A migration creates the single owner user.
- The database enforces the spec's rules:
  - exercise names are unique per user, ignoring case, and 1–80 characters long;
  - a user can have only one workout in progress, and a workout can't end before it starts;
  - weight ≥ 0 with up to 2 decimals, reps ≥ 0, and RPE 1–10 in half points;
  - deleting a workout deletes its exercises and sets;
  - an exercise used in a workout can't be deleted.
- Every row carries `user_id`, and the database itself rejects a child row whose user differs from
  its parent's. This prepares for multiple accounts.
- `/api/health` now also checks the database and answers 503 when it is unreachable.
- The app applies migrations at start-up and exits if they fail, so it never runs against a
  half-migrated database.
- Tests run against PGlite (real Postgres in WebAssembly) with the real migrations: 52 tests.
- Docker: a `Dockerfile` (Node 24 Alpine, non-root, healthcheck) and `compose.yaml` with `app` and
  `db`. Both have healthchecks, and the data lives in the named volume `vektor-db`.
  `compose.dev.yaml` adds a separate development and e2e database (`vektor-dev` project,
  `127.0.0.1:5433`).
- CI also runs the e2e tests on a real Postgres container, checks that the committed migrations
  match the schema, builds the image and smoke-tests it (healthy, migrated, serves the app). It
  removes every container and image it creates.

**How to see it**
- `docker compose -f compose.dev.yaml up -d --wait`, then `npm run dev`, then open
  http://localhost:5173. It shows "Server: online", which now includes the database.
- Production stack (from `main`): `docker compose up -d --build --wait`, then
  http://127.0.0.1:3080/api/health.

**Builder decisions**
- The production app is on `127.0.0.1:3080` on this PC, not 3000, because Open WebUI already uses
  port 3000 here. You can change it with `VEKTOR_LOCAL_PORT` in `.env`.
- The persistence check used a row written with `psql`, because the first write API arrives in
  step 5. Steps 5 and 7 check it again through the API.
- In CI the image is built with the job's network: build containers on the CI daemon's default
  network cannot resolve DNS.

**Needs attention**
- `npm audit` reports 4 moderate findings in development-only tooling: an old esbuild inside
  drizzle-kit (its dev-server advisory). They don't ship in the app and the esbuild dev server is
  never run. Production dependencies have no findings.

## Step 1 — Repository, skeleton and CI (2026-11-22)

**What changed**
- New private repository [Alpacode-projects/vektor](https://github.com/Alpacode-projects/vektor).
- Node 24 project: a Vite + React 19 placeholder page served by a Hono API on one origin.
  `GET /api/health` answers `{ "status": "ok" }`. Unknown `/api/*` routes answer a JSON 404 in
  the shared error shape. Every other path returns the app, so deep links work on reload.
  Missing files under `/assets/` get a real 404, and traversal outside the client folder is
  blocked.
- TanStack Router (file routes) and TanStack Query, Tailwind CSS 4, and i18next (English) are
  wired from the start. The placeholder already shows its text through i18n.
- Checks: Prettier, ESLint (strict, type-aware), TypeScript (client, server and tooling
  separately), Vitest (29 tests), and Playwright on iPhone 17 (WebKit), Pixel 10 (Chromium) and
  desktop Chrome, with an axe WCAG 2.2 AA check (12 tests).
- `ci/validate.sh` runs all of the above plus the build, a check that the generated route tree
  is committed, and `npm audit` on production dependencies. The Validate workflow calls the
  pinned central workflow. Its [first run on `main`](https://github.com/Alpacode-projects/vektor/actions/runs/44985232606)
  passed.

**How to see it**
- `npm install`, then `npm run dev`, then open http://localhost:5173. It shows "Vektor" and
  "Server: online".
- `bash ci/validate.sh` runs the full CI validation locally.

**Builder decisions**
- The dev API runs with Node 24's built-in TypeScript support (`node --watch`) instead of
  `tsx`, which started very slowly under the dev launcher. Production runs code compiled by `tsc`.
- The production server listens on `127.0.0.1` unless `HOST` is set. The Docker image will set
  `0.0.0.0` in step 2, so nothing is exposed to the LAN by accident.
- Prettier formats code and config only, not Markdown, so the hand-written docs stay as written.

**Needs attention**
- Nothing.
