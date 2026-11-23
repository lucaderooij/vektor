#!/usr/bin/env bash
# Checks the CI helpers in ci/lib.sh: a step over its time limit fails (and says so), a step
# within it passes its exit code through, and leftovers of an earlier run are removed.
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
trap 'docker rm -f "$leftover" "$keeper" >/dev/null 2>&1 || true' EXIT
remove_leftovers
[[ -z "$(docker ps -aq --filter "name=^${leftover}$")" ]] || fail 'a leftover container was kept'
[[ -n "$(docker ps -aq --filter "name=^${keeper}$")" ]] || fail 'an unrelated container was removed'

echo 'lib-check: CI helpers OK'
