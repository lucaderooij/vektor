#!/usr/bin/env bash
# Deploys the production stack from a validated, clean main, after a backup.
#   bash scripts/deploy.sh             deploy
#   bash scripts/deploy.sh --check     only check whether it may be deployed
#   bash scripts/deploy.sh --rollback  start the previously deployed app again (not the database)
# Validated: the files are identical to those of a commit that passed scripts/validate.sh on this
# PC (recorded in .git/vektor-validated), e.g. the branch that was just merged.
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

  tree="$(git rev-parse 'HEAD^{tree}')"
  local ledger match
  ledger="$(git rev-parse --git-common-dir)/vektor-validated"
  match="$(grep -m1 "^$tree " "$ledger" 2>/dev/null || true)"
  if [[ -n "$match" ]]; then
    sha="$(cut -d' ' -f2 <<<"$match")"
    echo "Validated: ${head:0:7} has the same files as ${sha:0:7}, which passed scripts/validate.sh."
    return
  fi
  refuse "no commit that passed scripts/validate.sh has the same files as ${head:0:7}."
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
