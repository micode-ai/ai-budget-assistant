#!/usr/bin/env bash
# Runs scripts/deploy.sh against a fake `docker` and `git`: which image ends up as `latest` when a
# step fails. Touches nothing outside a temporary folder. Run by api-quality.yml.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FAILED=0

# case <name> <expected exit> <expected api image> <expected previous image> <expected log text> <env...> -- <args...>
case_() {
  local name="$1" want_code="$2" want_image="$3" want_previous="$4" want_text="$5"; shift 5
  local dir; dir="$(mktemp -d)"
  mkdir -p "$dir/bin" "$dir/app" "$dir/tags"
  echo "POSTGRES_PASSWORD=x" > "$dir/app/.env.production"
  sed -e "s#^APP_DIR=.*#APP_DIR=\"$dir/app\"#" -e 's/\r$//' "$HERE/deploy.sh" > "$dir/deploy.sh"
  echo old > "$dir/running"; echo old > "$dir/tags/ai-budget-api:latest"; echo old > "$dir/tags/ai-budget-admin:latest"
  if [[ " $* " != *" NO_PREVIOUS=1 "* ]]; then echo older > "$dir/tags/ai-budget-api:previous"; echo older > "$dir/tags/ai-budget-admin:previous"; fi
  cat > "$dir/bin/docker" <<'FAKE'
#!/usr/bin/env bash
T="$FAKE_DIR/tags"; echo "$*" >> "$FAKE_DIR/calls"
key() { echo "$1" | tr '/' '_'; }
case "$1" in
  compose)
    [[ "$*" == *version* ]] && exit 0
    [[ "$*" == *" build "* ]] && { echo built > "$T/ai-budget-api:latest"; echo built > "$T/ai-budget-admin:latest"; exit 0; }
    [[ "$*" == *"run --rm migrator"* ]] && exit "${MIGRATE_EXIT:-0}"
    [[ "$*" == *"ps -q postgres"* ]] && { echo pg; exit 0; }
    [[ "$*" == *"API_STANDBY=true api"* ]] && { cp "$T/ai-budget-api:latest" "$FAKE_DIR/standby"; exit 0; }
    [[ "$*" == *"--force-recreate api admin"* ]] && cp "$T/ai-budget-api:latest" "$FAKE_DIR/running"
    exit 0 ;;
  exec)
    [[ "$2" == budget-api-standby ]] && { ! grep -qx "${BROKEN:-none}" "$FAKE_DIR/standby"; exit $?; }
    grep -qxE "${BROKEN:-none}|${BROKEN_MAIN:-none}" "$FAKE_DIR/running" && exit 1; exit 0 ;;
  rm) [[ "$*" == *budget-api-standby* ]] && rm -f "$FAKE_DIR/standby"; exit 0 ;;
  inspect) [[ "$*" == *Health* ]] && echo healthy || cat "$FAKE_DIR/running"; exit 0 ;;
  pull) [[ -n "${PULL_FAILS:-}" ]] && exit 1; echo "${PULLED:-new}" > "$T/$(key "$3")"; exit 0 ;;
  tag) if [[ -f "$T/$(key "$2")" ]]; then cp "$T/$(key "$2")" "$T/$(key "$3")"; else echo "$2" > "$T/$(key "$3")"; fi; exit 0 ;;
  image) [[ "$2" == inspect ]] && { cat "$T/$(key "${!#}")" 2>/dev/null; exit $?; }; exit 0 ;;
  *) exit 0 ;;
esac
FAKE
  printf '#!/usr/bin/env bash\nexit 0\n' > "$dir/bin/git"
  chmod +x "$dir/bin/"*
  local vars=(); while [[ "$1" != "--" ]]; do vars+=("$1"); shift; done; shift
  local out code
  out="$(env PATH="$dir/bin:$PATH" FAKE_DIR="$dir" UP_ATTEMPTS=2 UP_PAUSE=0 SWITCH_PAUSE=0 "${vars[@]}" bash "$dir/deploy.sh" "$@" 2>&1)"; code=$?
  local previous; previous="$(cat "$dir/tags/ai-budget-api:previous" 2>/dev/null || echo none)"
  local latest running; latest="$(cat "$dir/tags/ai-budget-api:latest")"; running="$(cat "$dir/running")"
  local left=""; [[ -f "$dir/standby" ]] && left=", standby left behind"
  if [[ -z "$left" && $code -eq $want_code && "$running" == "$want_image" && "$latest" == "$want_image" && "$previous" == "$want_previous" && "$out" == *"$want_text"* ]]; then
    echo "ok   $name"
  else
    echo "FAIL $name: exit $code, running $running, latest $latest, previous $previous$left"; echo "$out" | tail -15; FAILED=1
  fi
  rm -rf "$dir"
}

case_ "a good version is started"                0 new   old   "Deployment complete"           IMAGE_TAG=abc --
case_ "a bad version never replaces the running"  1 old   older "running one was not touched"   IMAGE_TAG=abc BROKEN=new --
case_ "a version that fails after it is undone"  1 old   old   "previous version is running"   IMAGE_TAG=abc BROKEN_MAIN=new --
case_ "the standby copy answers in between"      0 new   old   "The standby copy answers"      IMAGE_TAG=abc --
case_ "a failed pull changes nothing"            1 old   older "Pulling images"                IMAGE_TAG=abc PULL_FAILS=1 --
case_ "a failed migration changes nothing"       1 old   older "Running database migrations"   IMAGE_TAG=abc MIGRATE_EXIT=1 --
case_ "without a tag it builds on the server"    0 built old   "Building containers"           A=1 --
case_ "a bad build on the server is refused too" 1 old   older "running one was not touched"   BROKEN=built --
case_ "the same version keeps the earlier one"   0 old   older "Deployment complete"           IMAGE_TAG=abc PULLED=old --
case_ "a broken version is not remembered"       0 new   older "are kept"                      IMAGE_TAG=abc BROKEN=old --
case_ "a rollback by hand starts the earlier one" 0 older older "Going back"                   A=1 -- rollback
case_ "a rollback needs an earlier version"      1 old   none  "nothing to go back to"         NO_PREVIOUS=1 -- rollback
exit "$FAILED"
