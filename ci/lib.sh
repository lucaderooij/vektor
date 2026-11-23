# Helpers for ci/validate.sh, checked by ci/lib-check.sh. Sourced, not run.

# Runs a step with a time limit, so a hang fails within minutes instead of holding the shared
# runner for hours (a stuck image build once sat for 37 minutes). Exit codes pass through; a
# time-out returns 124 (137 if the step had to be killed) and names the step.
limit() {
  local duration=$1
  shift
  local status=0
  timeout --kill-after=30s "$duration" "$@" || status=$?
  if [[ $status == 124 || $status == 137 ]]; then
    echo "Step timed out after ${duration}: $*" >&2
  fi
  return "$status"
}

# Removes containers and images left by an earlier run that could not clean up (a cancelled
# run can be killed before its exit trap runs; its Postgres then holds the port and every
# later run fails). The runner runs one job at a time, so anything named vektor-ci-* that is
# here before this run starts is a leftover.
remove_leftovers() {
  local containers images
  containers="$(docker ps -aq --filter 'name=^vektor-ci-')"
  if [[ -n "$containers" ]]; then
    echo "Removing leftover containers: $(docker ps -a --filter 'name=^vektor-ci-' --format '{{.Names}}' | tr '\n' ' ')"
    # shellcheck disable=SC2086 # one id per word
    docker rm -f $containers >/dev/null
  fi
  images="$(docker images --format '{{.Repository}}:{{.Tag}}' | { grep '^vektor-ci-' || true; })"
  if [[ -n "$images" ]]; then
    echo "Removing leftover images: $(echo "$images" | tr '\n' ' ')"
    # shellcheck disable=SC2086 # one name per word
    docker image rm -f $images >/dev/null
  fi
}

# Fails when a process matching the given text runs in the Docker daemon. A cancelled image build
# can leave its processes running there, where remove_leftovers can't see them; they then use the
# memory the next run needs, until the daemon is restarted. Only looks: the daemon is shared.
check_no_running_build() {
  local processes running
  # Not being able to look is a failure too, never "nothing found".
  processes="$(limit 5m docker run --rm --pid=host --entrypoint ps postgres:18.7-alpine -o pid,args)" ||
    return 1
  running="$(grep -F -- "$1" <<<"$processes" || true)"
  if [[ -n "$running" ]]; then
    echo 'A build of an earlier run is still running in the Docker daemon. Restart the daemon before the next run:' >&2
    echo "$running" >&2
    return 1
  fi
}
