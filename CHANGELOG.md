# Changelog

One entry per completed step, newest first.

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
