# Step 1 — Repository, skeleton and CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A private repo `Alpacode-projects/vektor` with a Node 24 project where a Hono server serves
`/api/*` and a Vite + React placeholder page, all checks wired into `ci/validate.sh`, and the
Validate workflow green on `main`.

**Architecture:** One package. `src/server/app.ts` exports a Hono app factory; `src/server/index.ts`
is the production entry that also serves the built SPA from `dist/client` with an `index.html`
fallback. In development Vite serves the client on 5173 and proxies `/api` to the API on 3001
(`src/server/dev.ts`). The server is compiled with `tsc` to `dist/node`.

**Tech Stack:** TypeScript 6.0.3 · Node 24 · React 19.3 · Vite 8 · TanStack Router (file-based) +
Query 5 · Tailwind CSS 4 · Hono 4 + @hono/node-server 2 · Zod 4 · i18next · Vitest 5 · Playwright 1.65
+ axe · ESLint 10 + typescript-eslint · Prettier 3.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 5, 6, 8, 11, 12 step 1).

## Global Constraints

- Pin exact dependency versions (no `^`/`~`); `package-lock.json` committed; `"engines": { "node": "24.x" }`.
- Errors use one shape: `{ "error": { "code": "...", "message": "..." } }` with proper status codes.
- Every user-facing string goes through i18n (`src/client/i18n/en.json`), English only.
- Mobile first: inputs ≥ 16 px, `viewport-fit=cover`, `dvh` not `100vh`.
- No third-party analytics, trackers, telemetry, or non-self-hostable services.
- `ci/validate.sh`: Node 24 asserted, every check required, no `--if-present`, no silent skips; it
  must remove any containers it starts.
- Workflow: copy of the central template, pinned to
  `Alpacode-projects/ci-infrastructure/.github/workflows/validate.yml@6a3cedc22d62b122e3a38545b1f91271614033cf`.
- LF line endings for everything (`.gitattributes`).
- The production server binds `127.0.0.1` unless `HOST` is set (Docker sets `0.0.0.0` in step 2).

## Review Focus

1. `GET /api` (no trailing slash) and `GET /api/` must return the JSON 404, not `index.html`.
2. A non-GET request to an unknown `/api/*` route (e.g. `POST /api/nope`) returns the JSON 404.
3. Deep links with dots (`/workouts/2026.11.22`) that are not real files fall back to `index.html`.
4. Path traversal (`/../package.json`, `/%2e%2e/package.json`) never serves files outside `dist/client`.
5. A missing static asset under `/assets/` returns 404, not `index.html` (stale cached HTML must not
   get HTML back for a script URL).

Each is pinned by a test in Task 2.

---

### Task 1: Tooling, health endpoint and API 404

**Files:**
- Create: `package.json`, `.gitattributes`, `.gitignore`, `.prettierrc.json`, `.prettierignore`,
  `eslint.config.js`, `tsconfig.json`, `tsconfig.base.json`, `tsconfig.client.json`,
  `tsconfig.server.json`, `tsconfig.tools.json`, `vitest.config.ts`, `.env.example`
- Create: `src/server/app.ts`, `src/server/errors.ts`, `src/shared/api-error.ts`
- Test: `src/server/app.test.ts`

**Interfaces:**
- Produces: `createApp(options?: { clientDir?: string }): Hono` in `src/server/app.ts`.
- Produces: `apiError(code: string, message: string): ApiErrorBody` and the Zod schema
  `apiErrorSchema` / type `ApiErrorBody` in `src/shared/api-error.ts`.
- Produces: `GET /api/health` → `200 { "status": "ok" }` (step 2 adds the database check).

- [ ] **Step 1: Write the failing tests** — `GET /api/health` returns 200 and `{ status: "ok" }`;
  `GET /api/does-not-exist`, `GET /api`, `GET /api/` and `POST /api/nope` each return 404 with
  `content-type` containing `application/json` and a body that parses with `apiErrorSchema` and has
  `error.code === "not_found"`.
- [ ] **Step 2: Run `npm test`** — expected: FAIL (`createApp` not found).
- [ ] **Step 3: Implement `createApp`** — Hono app with an `/api` sub-app: `/health` route, and a
  catch-all on `/api` and `/api/*` (all methods) returning the JSON 404. A global `onError` returns
  `500 { error: { code: "internal", message: "Internal server error" } }` without leaking details.
- [ ] **Step 4: Run `npm test`** — expected: PASS. Also `npm run lint`, `npm run typecheck`,
  `npm run format:check` pass.

### Task 2: Serving the client and SPA fallback

**Files:**
- Modify: `src/server/app.ts`
- Create: `src/server/index.ts` (production entry), `src/server/dev.ts` (API only, port 3001),
  `src/server/config.ts`
- Test: `src/server/static.test.ts`, `src/server/config.test.ts`

**Interfaces:**
- Consumes: `createApp` from Task 1.
- Produces: `loadConfig(env: NodeJS.ProcessEnv): { port: number; host: string }` — `PORT` default
  `3000`, `HOST` default `127.0.0.1`; an invalid `PORT` (non-integer, < 1, > 65535) throws.
- Produces: `npm run start` = `node dist/node/server/index.js`, serving `dist/client`.

- [ ] **Step 1: Write the failing tests** — using a temp dir with `index.html` (`<p>shell</p>`) and
  `assets/app.js`: `GET /` and `GET /workouts/2026.11.22` return 200 HTML containing `shell`;
  `GET /assets/app.js` returns the file; `GET /assets/missing.js` returns 404; `/../package.json`
  and `/%2e%2e/package.json` never return content outside the temp dir; the API cases from Task 1
  still return JSON when `clientDir` is set; `index.html` is served with `cache-control: no-cache`.
  Config: defaults, overrides, and `PORT=abc` / `PORT=70000` throw.
- [ ] **Step 2: Run `npm test`** — expected: FAIL.
- [ ] **Step 3: Implement** static serving with `serveStatic` from `@hono/node-server/serve-static`
  rooted at `clientDir`, then a GET fallback to `index.html` for paths not under `/assets/`;
  `loadConfig` with Zod; `index.ts` runs migrations later (step 2) and calls `serve`.
- [ ] **Step 4: Run `npm test`** — expected: PASS.

### Task 3: Placeholder page, dev server, Playwright

**Files:**
- Create: `index.html`, `vite.config.ts`, `src/client/main.tsx`, `src/client/routes/__root.tsx`,
  `src/client/routes/index.tsx`, `src/client/routeTree.gen.ts` (generated, committed),
  `src/client/i18n/index.ts`, `src/client/i18n/en.json`, `src/client/styles/app.css`,
  `src/client/api/health.ts`, `playwright.config.ts`, `e2e/placeholder.spec.ts`

**Interfaces:**
- Consumes: `GET /api/health`.
- Produces: i18n via `useTranslation()`; keys `app.name`, `placeholder.tagline`,
  `placeholder.server.{checking,ok,unreachable}`.

- [ ] **Step 1: Write the failing e2e test** — on `/`: heading "Vektor" visible; status text
  "Server: online" appears; axe (`@axe-core/playwright`, tags `wcag2a, wcag2aa, wcag21a, wcag21aa,
  wcag22aa`) reports no violations; on `/some/deep/link` the page still loads (SPA fallback);
  `GET /api/nope` returns 404 JSON.
- [ ] **Step 2: Run `npm run build && npm run test:e2e`** — expected: FAIL.
- [ ] **Step 3: Implement** the placeholder (React 19, TanStack Router file routes via
  `@tanstack/router-plugin/vite`, QueryClientProvider, Tailwind via `@tailwindcss/vite`, i18next).
  `index.html` has `lang="en"`, `viewport-fit=cover`. Playwright projects: `iphone` (WebKit, latest
  iPhone profile), `android` (Chromium, latest Pixel profile), `desktop` (Desktop Chrome);
  `webServer` runs `npm run start` on port 4173 (`PORT=4173`); `workers: 1` in CI.
- [ ] **Step 4: Run `npm run test:e2e`** — expected: PASS on all three projects. Run `npm run dev`
  and confirm the page renders at `http://localhost:5173`.

### Task 4: CI, repository and bootstrap commit

**Files:**
- Create: `ci/validate.sh`, `.github/workflows/validate.yml`, `CHANGELOG.md`, `README.md`

- [ ] **Step 1:** `ci/validate.sh`: assert Node 24 → `npm ci` → `format:check` → `lint` →
  `typecheck` → `test` → `build` → `npm audit --omit=dev --audit-level=high` →
  `npx playwright install --with-deps chromium webkit` → `test:e2e`. (Postgres container and
  `docker build` join in step 2, with a cleanup `trap`.)
- [ ] **Step 2:** Run `bash ci/validate.sh` locally (Git Bash) — expected: all steps pass
  (the `--with-deps` system-package step is Linux-only; locally use `npx playwright install`).
- [ ] **Step 3:** `git init -b main`, create private `Alpacode-projects/vektor`, bootstrap commit
  straight to `main` (spec: the workflow must exist on the default branch), push.
- [ ] **Step 4:** Watch the Validate run on `main` until it finishes — expected: success.
- [ ] **Step 5:** Tick step 1 in PLAN.md, add the change log, commit on a branch → validate → PR →
  squash-merge.
