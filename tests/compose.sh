#!/bin/bash
# Disposable integration test for the hosted Linux runner. No production paths,
# public listeners, proxy network or sudo permissions are needed.
set -euo pipefail
unset COMPOSE_FILE COMPOSE_PROJECT_NAME
tmp=$(mktemp -d)
project="check${RANDOM}$$"
image="$project-launareiknir"
compose() { docker compose --project-directory "$tmp/compose" "$@"; }
cleanup() {
  compose down || true
  docker image rm "$image:latest" "$image:rollback" "$image:candidate" || true
  rm -rf "$tmp"
}
mkdir "$tmp/compose" "$tmp/origin"
cat > "$tmp/compose/compose.yaml" <<EOF_YAML
name: $project
services:
  launareiknir:
    build: ../host
    ports: ["127.0.0.1::80"]
EOF_YAML
trap cleanup EXIT
git archive HEAD | tar -x -C "$tmp/origin"
sed -i -e "s|/opt/launareiknir|$tmp/host|" -e "s|/opt/traefik|$tmp/compose|" \
  -e "s|traefik-launareiknir|$image|" "$tmp/origin/deploy.sh"
cd "$tmp/origin"
git init -qb main
git config user.email test@example.invalid
git config user.name test
git add -f .
git commit -qm verified
git clone -q . "$tmp/host"
# Seed the service with a working image lacking a HEALTHCHECK, like the first migration.
printf 'FROM nginx:alpine\nCOPY index.html /usr/share/nginx/html/\nHEALTHCHECK NONE\n' |
  docker build -t "$image" -f - .
compose up -d --no-build --pull never launareiknir
git rev-parse HEAD | bash "$tmp/host/deploy.sh"
good=$(docker image inspect -f '{{.Id}}' "$image")
url="http://$(compose port launareiknir 80)/"
curl -fsS -H 'X-Forwarded-Proto: https' -D "$tmp/headers" "$url" -o "$tmp/page"
grep -F 'id="current-calculator-root"' "$tmp/page"
grep -Fi "frame-ancestors 'none'" "$tmp/headers"
grep -Fi 'Strict-Transport-Security: max-age=' "$tmp/headers"

# Commit a deliberately unhealthy successor to the throwaway local remote only.
printf '\nHEALTHCHECK --interval=1s --retries=1 CMD exit 1\n' >> Dockerfile
git commit -qam unhealthy
if git rev-parse HEAD | bash "$tmp/host/deploy.sh" > "$tmp/result" 2>&1; then
  echo 'Unhealthy release unexpectedly succeeded' >&2
  exit 1
fi
cat "$tmp/result"
grep -F "Rollback verified: $good" "$tmp/result"
cid=$(compose ps -q launareiknir)
test "$(docker inspect -f '{{.Image}} {{.State.Health.Status}}' "$cid")" = "$good healthy"
