#!/usr/bin/env bash
# Deploys the production stack from a validated, clean main, after a backup.
#   bash scripts/deploy.sh             deploy
#   bash scripts/deploy.sh --check     only check whether it may be deployed
#   bash scripts/deploy.sh --rollback  start the previously deployed app again (not the database)
# Validated: the files are identical to those of a commit with a successful Validate run, e.g. the
# branch that was just merged. A failed run of main itself always blocks.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

refuse() {
  echo "Not deployed: $1" >&2
  exit 1
}

check() {
  [[ "$(git branch --show-current)" == main ]] || refuse 'not on main.'
  [[ -z "$(git status --porcelain)" ]] || refuse 'the working tree is not clean.'
  git fetch -q origin main
  local head tree sha
  head="$(git rev-parse HEAD)"
  [[ "$head" == "$(git rev-parse origin/main)" ]] || refuse 'main is not the same as origin/main.'

  local own
  own="$(gh run list --workflow validate.yml --commit "$head" --limit 1 --json conclusion --jq '.[0].conclusion // ""')"
  [[ "$own" == success || "$own" == '' ]] || refuse "Validate of main itself ended as: $own."

  tree="$(git rev-parse 'HEAD^{tree}')"
  for sha in $(gh run list --workflow validate.yml --status success --limit 50 --json headSha --jq '.[].headSha'); do
    git cat-file -e "$sha^{commit}" 2>/dev/null || git fetch -q origin "$sha" 2>/dev/null || continue
    if [[ "$(git rev-parse "$sha^{tree}")" == "$tree" ]]; then
      echo "Validated: ${head:0:7} has the same files as ${sha:0:7}, which passed Validate."
      return
    fi
  done
  refuse "no successful Validate run has the same files as ${head:0:7}."
}

healthy() {
  curl -fsS "http://127.0.0.1:${VEKTOR_LOCAL_PORT:-3080}/api/health" | grep -q '"database":"ok"'
}

case "${1:-}" in
  --check)
    check
    ;;
  --rollback)
    docker image inspect vektor-app:previous >/dev/null 2>&1 || refuse 'there is no previous image.'
    docker tag vektor-app:previous vektor-app:local
    docker compose up -d --no-build --wait app
    healthy
    echo 'The previous app is running again.'
    ;;
  '')
    check
    docker compose exec -T backup backup.sh
    if docker image inspect vektor-app:local >/dev/null 2>&1; then
      docker tag vektor-app:local vektor-app:previous
    fi
    docker compose up -d --build --wait
    healthy
    echo "Deployed $(git rev-parse --short HEAD)."
    ;;
  *)
    refuse "unknown option $1."
    ;;
esac
