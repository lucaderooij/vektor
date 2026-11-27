#!/usr/bin/env bash
# The full validation the central CI runner runs (design spec, section 11).
# Every step is required: no --if-present, no skipped tests. Runs from the repository root.
set -euo pipefail

step() { printf '\n=== %s ===\n' "$1"; }

# limit (time limits per step) and remove_leftovers, checked by ci/lib-check.sh.
# shellcheck source=ci/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# Containers and images this run creates, removed on exit (success or failure).
run_id="${GITHUB_RUN_ID:-local}-$$"
db_container="vektor-ci-db-${run_id}"
app_container="vektor-ci-app-${run_id}"
app_image="vektor-ci-app:${run_id}"
backup_container="vektor-ci-backup-${run_id}"
backup_image="vektor-ci-backup:${run_id}"
cleanup() {
  docker rm -f "$app_container" "$backup_container" "$db_container" >/dev/null 2>&1 || true
  docker image rm -f "$app_image" "$backup_image" >/dev/null 2>&1 || true
}
trap cleanup EXIT
# Cancelling a run sends SIGINT, then SIGTERM: leave through the cleanup above.
trap 'exit 130' INT
trap 'exit 143' TERM

# 5434, so a local run does not clash with the dev database on 5433.
db_port=5434
app_port=3100
db_url() { echo "postgres://vektor:vektor@$1:${db_port}/$2"; }

# On Linux (the CI runner) the CI daemon shares this job's network namespace, so containers use
# --network host. Docker Desktop's host network is not reachable from Windows, so local runs
# publish localhost ports and the app container reaches Postgres via host.docker.internal.
if [[ "$(uname -s)" == Linux ]]; then
  db_net=(--network host)
  app_net=(--network host)
  # Build containers on the CI daemon's bridge network cannot resolve DNS; the job's can.
  build_net=(--network host)
  db_host_from_app=127.0.0.1
else
  db_net=(-p "127.0.0.1:${db_port}:${db_port}")
  app_net=(-p "127.0.0.1:${app_port}:${app_port}")
  build_net=()
  db_host_from_app=host.docker.internal
fi

step 'Remove leftovers of earlier runs'
remove_leftovers
# Only on the runner, which runs one job at a time; a local daemon can have other builds.
if [[ "$(uname -s)" == Linux ]]; then
  check_no_running_build 'node /app/node_modules/.bin/vite build'
fi

step 'Node 24'
test "$(node -p 'process.versions.node.split(".")[0]')" = 24

step 'Install dependencies'
limit 15m npm ci

step 'Format'
npm run format:check

step 'Lint'
limit 15m npm run lint

step 'Typecheck'
limit 15m npm run typecheck

step 'Unit and API tests (PGlite)'
limit 15m npm test

step 'Build'
limit 15m npm run build

step 'Generated files are committed and current'
npx drizzle-kit check
# Regenerating must produce nothing new: the schema and the committed migrations agree.
npx drizzle-kit generate
git diff --exit-code -- src/client/routeTree.gen.ts drizzle/
test -z "$(git ls-files --others --exclude-standard -- drizzle/)"

step 'Audit production dependencies'
npm audit --omit=dev --audit-level=high

step 'CI helpers: time limits and leftover cleanup'
limit 5m bash ci/lib-check.sh

step 'Start Postgres for end-to-end and image tests'
docker run -d --name "$db_container" "${db_net[@]}" \
  -e POSTGRES_USER=vektor -e POSTGRES_PASSWORD=vektor -e POSTGRES_DB=vektor_e2e \
  postgres:18.7-alpine -p "$db_port" >/dev/null
for _ in $(seq 1 60); do
  if docker exec "$db_container" pg_isready -q -U vektor -d vektor_e2e -p "$db_port"; then break; fi
  sleep 1
done
docker exec "$db_container" pg_isready -U vektor -d vektor_e2e -p "$db_port"
docker exec "$db_container" psql -q -U vektor -d vektor_e2e -p "$db_port" \
  -c 'CREATE DATABASE vektor_smoke OWNER vektor'

step 'End-to-end tests (iPhone/WebKit, Android/Chromium, desktop)'
if [[ "$(uname -s)" == Linux ]]; then
  limit 15m npx playwright install --with-deps chromium webkit
else
  limit 15m npx playwright install chromium webkit
fi
# 28.8 minutes for 735 tests on 2026-11-27; 40 leaves room under the central job's 60.
limit 40m env E2E_DATABASE_URL="$(db_url 127.0.0.1 vektor_e2e)" npm run test:e2e

step 'Build the app image'
limit 20m docker build "${build_net[@]}" -t "$app_image" .

step 'Smoke-test the image: migrations on start-up, healthy, serves the app'
docker run -d --name "$app_container" "${app_net[@]}" \
  -e PORT="$app_port" -e DATABASE_URL="$(db_url "$db_host_from_app" vektor_smoke)" \
  "$app_image" >/dev/null
healthy=''
for _ in $(seq 1 60); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$app_container" 2>/dev/null || echo gone)"
  if [[ "$status" == healthy ]]; then
    healthy=yes
    break
  fi
  if [[ "$status" == gone || "$(docker inspect -f '{{.State.Running}}' "$app_container")" != true ]]; then
    break
  fi
  sleep 2
done
if [[ -z "$healthy" ]]; then
  docker logs "$app_container" || true
  echo 'The app container did not become healthy.' >&2
  exit 1
fi
curl -fsS "http://127.0.0.1:${app_port}/api/health" | grep -q '"database":"ok"'
curl -fsS "http://127.0.0.1:${app_port}/history" | grep -q '<div id="root">'
owner_rows="$(docker exec "$db_container" psql -tA -U vektor -d vektor_smoke -p "$db_port" \
  -c "select count(*) from users where id = '00000000-0000-4000-8000-000000000001'")"
test "$owner_rows" = 1

step 'Backups: image, schedule, retention, failure handling and restore check'
limit 20m docker build "${build_net[@]}" -t "$backup_image" docker/backup
if [[ "$(uname -s)" == Linux ]]; then
  backup_net='--network host'
else
  backup_net=''
fi
limit 15m env BACKUP_IMAGE="$backup_image" BACKUP_CONTAINER="$backup_container" \
  NET_ARGS="$backup_net" \
  PG_ENV="-e PGHOST=$db_host_from_app -e PGPORT=$db_port -e PGUSER=vektor -e PGPASSWORD=vektor -e PGDATABASE=vektor_e2e" \
  bash ci/backup-check.sh

step 'All checks passed'
