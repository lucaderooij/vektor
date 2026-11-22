# Vektor

Self-hosted strength-training logger (PWA). Private project; see [CLAUDE.md](CLAUDE.md) for the
rules and [PLAN.md](PLAN.md) for the roadmap.

## Develop

Requires Node 24.

```sh
npm install
npm run dev          # http://localhost:5173 (API on :3001, proxied under /api)
npm test             # unit and API tests
npm run build        # client to dist/client, server to dist/node
npm start            # production server on http://127.0.0.1:3000
npm run test:e2e     # Playwright against the production build (run `npm run build` first)
bash ci/validate.sh  # everything CI runs
```

`npx playwright install chromium webkit` once before the first end-to-end run.
