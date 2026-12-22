#!/bin/bash
# Exercise the actual script against a local Git remote and a stateful Docker double.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid
export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid
export fixture=$tmp PATH="$tmp:$PATH"
git init -q -b main "$tmp/origin"
sed -e "s|/opt/launareiknir|$tmp/host|" -e "s|/opt/traefik|$tmp/compose|" deploy.sh > "$tmp/origin/deploy.sh"
cd "$tmp/origin"
git add deploy.sh
git commit -qm base
base=$(git rev-parse HEAD)
git clone -q . "$tmp/host"
echo verified > revision
git add revision
git commit -qm target
target=$(git rev-parse HEAD)

cat > "$tmp/docker" <<'DOUBLE'
#!/bin/bash
set -eu
cd "$fixture"
echo "$*" >> calls
active=$(cat active)
case "$*" in
  "compose --project-directory $fixture/compose ps -q launareiknir")
    if [[ $scenario != absent ]]; then echo container; fi ;;
  'inspect -f {{.Config.Image}} container') echo traefik-launareiknir ;;
  'inspect -f {{.Image}} container') echo "$active" ;;
  'image inspect -f '*revision*) echo unknown ;;
  'inspect -f '*State.Health*)
    if [[ $active == old ]]; then
      echo "old running none"
    else
      case $scenario in
        timeout) echo 'new running starting' ;;
        missing) echo 'new running none' ;;
        wrong) echo 'other running healthy' ;;
        unhealthy|broken) echo 'new running unhealthy' ;;
        *) echo 'new running healthy' ;;
      esac
    fi ;;
  'exec container wget '*)
    [[ $scenario != bad_previous ]]
    echo '<div id="current-calculator-root">' ;;
  'build --pull --label org.opencontainers.image.revision='*)
    if [[ $scenario == main_advanced ]]; then git -C origin commit --allow-empty -qm next; fi
    git get-tar-commit-id > built
    cat >/dev/null
    [[ $scenario != build_failed ]] ;;
  'image inspect -f {{.Id}} traefik-launareiknir:candidate') echo new ;;
  'image tag old traefik-launareiknir:rollback') echo old > rollback ;;
  'image tag '*' traefik-launareiknir:latest') echo "$3" > latest ;;
  "compose --project-directory $fixture/compose up -d --no-build --pull never --no-deps --force-recreate launareiknir")
    if [[ $scenario == broken && $(cat latest) == old ]]; then exit 1; fi
    cp latest active
    [[ $scenario != up_failed || $(cat active) != new ]] ;;
  *) echo "Unexpected Docker call: $*" >&2; exit 2 ;;
esac
DOUBLE
printf '#!/bin/bash\nexit 0\n' > "$tmp/sleep"
chmod +x "$tmp/docker" "$tmp/sleep"
cd "$tmp"
run_case() {
  export scenario=$1
  local expected=$2 input=${3-$target} rc=0
  echo old > active
  rm -f calls rollback built
  bash host/deploy.sh <<< "$input" >log 2>&1 || rc=$?
  case $expected in
    rejected) [[ $rc != 0 && ! -e calls ]] ;;
    preserved) [[ $rc != 0 && ! -e rollback && $(cat active) == old ]] ;;
    restored) [[ $rc != 0 && $(cat rollback) == old && $(cat active) == old ]] && grep -q 'Rollback verified' log ;;
    alarm) [[ $rc != 0 ]] && grep -q 'ROLLBACK FAILED' log ;;
    deployed)
      [[ $rc == 0 && $(cat built) == "$target" && $(cat active) == new && $(cat rollback) == old ]] &&
      grep -q "revision=$target -t traefik-launareiknir:candidate" calls &&
      grep -q "Deployed revision=$target image=new" log ;;
  esac || { echo "FAIL $scenario"; cat log; exit 1; }
  echo "PASS $scenario"
}
run_case empty rejected ''
run_case invalid rejected 'main'
run_case stale rejected "$base"
touch host/untracked
run_case dirty rejected
rm host/untracked
git -C host switch -qc other
run_case wrong_branch rejected
git -C host switch -q main
(
  flock -n 8
  run_case locked rejected
) 8<host/.git
git -C host commit --allow-empty -qm divergent
run_case divergent rejected
git -C host reset --quiet --soft "$base"
run_case absent preserved
run_case bad_previous preserved
run_case build_failed preserved
run_case success deployed
for failure in unhealthy timeout missing wrong up_failed; do run_case "$failure" restored; done
run_case broken alarm
run_case main_advanced deployed
run_case superseded rejected
echo '# script changed' >> origin/deploy.sh
git -C origin commit -qam changed
run_case script_mismatch rejected "$(git -C origin rev-parse HEAD)"
