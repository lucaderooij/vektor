#!/usr/bin/env bash
# Checks the CI helpers in ci/lib.sh: a step over its time limit fails (and says so), a step
# within it passes its exit code through, leftovers of an earlier run are removed, a build still
# running from one is found, and the image's build step ends itself.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ci/lib.sh
source "$here/lib.sh"

fail() {
  echo "lib-check: $1" >&2
  exit 1
}

# Within the limit: exit codes pass through.
limit 10s true || fail 'a passing step failed'
status=0
limit 10s bash -c 'exit 3' || status=$?
[[ $status == 3 ]] || fail "a failing step returned $status, not 3"

# Over the limit: fails with 124 and names the step.
status=0
message="$(limit 1s sleep 30 2>&1)" || status=$?
[[ $status == 124 ]] || fail "a hanging step returned $status, not 124"
[[ $message == *'timed out after 1s: sleep 30'* ]] || fail "no time-out message: $message"

# Leftovers: a container named like an earlier run's is removed; others are kept.
leftover="vektor-ci-db-lib-check-$$"
keeper="lib-check-keep-$$"
docker run -d --name "$leftover" --entrypoint sleep postgres:18.7-alpine 300 >/dev/null
docker run -d --name "$keeper" --entrypoint sleep postgres:18.7-alpine 300 >/dev/null
stuck="vektor-ci-stuck-lib-check-$$"
limited="vektor-ci-limited-lib-check-$$"
trap 'docker rm -f "$leftover" "$keeper" "$stuck" "$limited" >/dev/null 2>&1 || true' EXIT
remove_leftovers
[[ -z "$(docker ps -aq --filter "name=^${leftover}$")" ]] || fail 'a leftover container was kept'
[[ -n "$(docker ps -aq --filter "name=^${keeper}$")" ]] || fail 'an unrelated container was removed'

# A build still running in the daemon is found and named; without one, nothing is reported.
marker="86${$}"
check_no_running_build "sleep $marker" || fail 'a build was reported though none is running'
docker run -d --name "$stuck" --entrypoint sleep postgres:18.7-alpine "$marker" >/dev/null
status=0
message="$(check_no_running_build "sleep $marker" 2>&1)" || status=$?
[[ $status != 0 ]] || fail 'a running build was not found'
[[ $message == *"sleep $marker"* ]] || fail "the running build was not named: $message"
docker rm -f "$stuck" >/dev/null

# The image's build step ends itself, with everything it started, before the limit on
# `docker build` does: cancelling a build can leave its processes running in a daemon that is
# short of memory. Run as Docker runs it (/bin/sh -c, as process 1), with a hanging command.
build_step="$(grep -E '^RUN .*npm run build' "$here/../Dockerfile" | cut -d' ' -f2-)"
hang="2s sh -c 'sleep 60 & sleep 60'"
hanging="${build_step/15m npm run build/"$hang"}"
[[ $hanging != "$build_step" ]] || fail "the image's build step has no 15m limit: $build_step"
status=0
SECONDS=0
MSYS_NO_PATHCONV=1 timeout 30s docker run --name "$limited" --entrypoint /bin/sh \
  postgres:18.7-alpine -c "$hanging" >/dev/null 2>&1 || status=$?
[[ $status != 0 ]] || fail 'a hanging build step passed'
((SECONDS < 20)) || fail "a hanging build step ran for ${SECONDS}s past its 2s limit"
docker rm -f "$limited" >/dev/null

echo 'lib-check: CI helpers OK'
