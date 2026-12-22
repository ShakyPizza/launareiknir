#!/bin/bash
set -euo pipefail

readonly REPOSITORY_DIR='/opt/launareiknir'
readonly COMPOSE_DIR='/opt/traefik'
readonly image='traefik-launareiknir'

die() { echo "$*" >&2; exit 1; }
compose() { docker compose --project-directory "$COMPOSE_DIR" "$@"; }
activate() {
  docker image tag "$1" "$image:latest" || return 1
  compose up -d --no-build --pull never --no-deps --force-recreate launareiknir
}

# Only the pre-migration image may lack a Docker health check.
check_service() {
  local expected=$1 mode=$2 cid state attempt
  cid=$(compose ps -q launareiknir) || return 1
  [[ -n $cid && $cid != *$'\n'* ]] || return 1
  for ((attempt=0; attempt<30; attempt++)); do
    state=$(docker inspect -f '{{.Image}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$cid") || return 1
    case "$state" in
      "$expected running healthy") return 0 ;;
      "$expected running starting") ;;
      "$expected running none")
        [[ $mode == previous ]] || return 1
        if docker exec "$cid" wget -q -T 2 -O - http://127.0.0.1/ | grep -F 'id="current-calculator-root"' >/dev/null; then
          return 0
        fi ;;
      *) echo "Unexpected container state: $state" >&2; return 1 ;;
    esac
    sleep 1
  done
  echo "Health check timed out for $expected" >&2
  return 1
}

rollback() {
  trap - EXIT
  trap '' HUP INT TERM
  echo "Deployment failed. Restoring $previous (revision $before)..." >&2
  if activate "$previous" && check_service "$previous" previous; then
    echo "Rollback verified: $previous" >&2
  else
    echo "ROLLBACK FAILED. Inspect launareiknir. Previous image: $image:rollback ($previous)" >&2
  fi
  exit 1
}

# Keep sudo's existing no-argument command. Never take a ref, path or command
# from the runner. The installed script and checkout must be admin-controlled.
[[ $# == 0 ]] || die 'No arguments allowed'
IFS= read -r -t 5 -n 41 target || die 'Missing deployment SHA'
[[ $target =~ ^[0-9a-f]{40}$ ]] || die 'Expected the full lowercase commit SHA'
cd "$REPOSITORY_DIR"
exec 9<.git
flock -n 9 || die 'Another deployment is running'
branch=$(git symbolic-ref --short HEAD)
[[ $branch == main ]] || die 'Expected main checkout'
changes=$(git status --porcelain --untracked-files=all)
[[ -z $changes ]] || die 'Refusing to deploy with local changes'
git fetch --quiet --no-tags origin refs/heads/main
tip=$(git rev-parse --verify 'FETCH_HEAD^{commit}')
[[ $target == "$tip" ]] || die "Stale or unapproved target $target (main is $tip)"
git merge-base --is-ancestor HEAD "$target" || die 'Non-fast-forward history'
git show "$target:deploy.sh" | cmp -s - deploy.sh || die 'Install reviewed deploy.sh first'

cid=$(compose ps -q launareiknir)
[[ -n $cid && $cid != *$'\n'* ]] || die 'Expected one running service to protect'
ref=$(docker inspect -f '{{.Config.Image}}' "$cid")
[[ $ref == "$image" || $ref == "$image:latest" ]] || die "Unexpected Compose image: $ref"
previous=$(docker inspect -f '{{.Image}}' "$cid")
before=$(docker image inspect -f '{{with index .Config.Labels "org.opencontainers.image.revision"}}{{.}}{{else}}unknown{{end}}' "$previous")
echo "Before: checkout=$(git rev-parse HEAD) revision=$before image=$previous"
check_service "$previous" previous || die 'No healthy rollback target'

# Use only tracked bytes from the verified commit, even if main moves mid-build.
git merge --quiet --ff-only "$target"
git archive "$target" | docker build --pull --label "org.opencontainers.image.revision=$target" -t "$image:candidate" -
candidate=$(docker image inspect -f '{{.Id}}' "$image:candidate")
echo "Candidate: revision=$target image=$candidate"
if [[ $candidate == "$previous" ]]; then
  check_service "$candidate" candidate || die 'Existing candidate is unhealthy'
else
  docker image tag "$previous" "$image:rollback"
  trap rollback EXIT
  trap 'exit 1' HUP INT TERM
  activate "$candidate"
  check_service "$candidate" candidate
  trap - EXIT HUP INT TERM
fi
echo "Deployed revision=$target image=$candidate"
