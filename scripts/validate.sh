#!/usr/bin/env bash
# Validates a commit on this PC (there is no CI runner): runs ci/validate.sh in a clean, temporary
# worktree of that commit and, when it passes, records it.
#   bash scripts/validate.sh            validate the branch that is checked out (its pushed tip)
#   bash scripts/validate.sh <ref>      validate another branch or commit
# A pass is recorded twice: the commit's files (its tree) in .git/vektor-validated, which
# scripts/deploy.sh checks, and a "Validate" commit status on GitHub, shown on the pull request.
# Only committed files count; uncommitted changes are never validated.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

ref="${1:-HEAD}"
sha="$(git rev-parse --verify "$ref^{commit}")"
tree="$(git rev-parse "$sha^{tree}")"
ledger="$(git rev-parse --git-common-dir)/vektor-validated"
repo="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"

status() {
  gh api -X POST "repos/$repo/statuses/$sha" -f state="$1" -f context=Validate \
    -f description="$2" >/dev/null 2>&1 || echo "(Could not set the GitHub status: is $sha pushed?)" >&2
}

dir="$(mktemp -d)/vektor-validate"
git worktree add -q --detach "$dir" "$sha"
cleanup() { git worktree remove --force "$dir" >/dev/null 2>&1 || true; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Validating ${sha:0:7} in $dir"
status pending 'Running ci/validate.sh on the owner'"'"'s PC'
log="$dir.log"
if (cd "$dir" && bash ci/validate.sh) 2>&1 | tee "$log"; then
  printf '%s %s %s\n' "$tree" "$sha" "$(date -u +%FT%TZ)" >>"$ledger"
  status success 'ci/validate.sh passed'
  echo "Validated: ${sha:0:7} (files $tree)."
else
  status failure 'ci/validate.sh failed'
  echo "Validation failed for ${sha:0:7}; log: $log" >&2
  exit 1
fi
