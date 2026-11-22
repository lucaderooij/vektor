# Vektor

Self-hosted strength-training logger (PWA). Private project; see [CLAUDE.md](CLAUDE.md) for the
rules and [PLAN.md](PLAN.md) for the roadmap.

## Develop

Requires Node 24 and Docker Desktop.

```sh
npm install
docker compose -f compose.dev.yaml up -d --wait   # dev + e2e database on 127.0.0.1:5433
npm run dev          # http://localhost:5173 (API on :3001, proxied under /api)
npm test             # unit and API tests (PGlite, no Docker needed)
npm run build        # client to dist/client, server to dist/node
npm run test:e2e     # Playwright against the production build (run `npm run build` first)
npm run db:generate  # after changing src/server/db/schema.ts: write a new migration
bash ci/validate.sh  # everything CI runs
```

`npx playwright install chromium webkit` once before the first end-to-end run.

## Run

From a validated, clean `main`, with `.env` filled in from `.env.example`:

```sh
docker compose up -d --build --wait
```

The app is on https://vektor.<tailnet>.ts.net from any device on the tailnet (Tailscale serve, HTTPS),
and on http://127.0.0.1:3080 on this PC (`VEKTOR_LOCAL_PORT`). Migrations run on start-up.
The development database is a separate Compose project (`vektor-dev`) and never touches this data.
