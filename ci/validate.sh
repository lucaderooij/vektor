#!/usr/bin/env bash
# The full validation the central CI runner runs (design spec, section 11).
# Every step is required: no --if-present, no skipped tests. Runs from the repository root.
set -euo pipefail

step() { printf '\n=== %s ===\n' "$1"; }

step 'Node 24'
test "$(node -p 'process.versions.node.split(".")[0]')" = 24

step 'Install dependencies'
npm ci

step 'Format'
npm run format:check

step 'Lint'
npm run lint

step 'Typecheck'
npm run typecheck

step 'Unit and API tests'
npm test

step 'Build'
npm run build

step 'Generated route tree is committed and current'
git diff --exit-code -- src/client/routeTree.gen.ts

step 'Audit production dependencies'
npm audit --omit=dev --audit-level=high

step 'End-to-end tests (iPhone/WebKit, Android/Chromium, desktop)'
if [[ "$(uname -s)" == Linux ]]; then
  npx playwright install --with-deps chromium webkit
else
  npx playwright install chromium webkit
fi
npm run test:e2e

step 'All checks passed'
