#!/usr/bin/env bash
# Flint's checks on a real Linux desktop (Zorin), on the box itself: the steps of
# scripts/linux/inside.sh, one log per step in $FLINT_BATTERY_LOGS (~/battery), a line per
# step in its `summary` (milestone 84; before, ~/battery/run2.sh outside the repository).
#
#   scripts/linux/battery.sh                      # every step
#   scripts/linux/battery.sh tests,cli            # some
#   FLINT_TEST_JOBS=2 scripts/linux/battery.sh    # suites two at a time (default: cores less one)
#
# Run it from the box's one clone, the same folder on every branch: cfire's object cache
# is keyed by content and by each unit's path (docs/check-times.md, notes for 84), so a
# fresh folder per run or per branch would compile everything again. A long run is started
# detached from the Mac (`flint exec` ends after ~10 min) and its summary polled:
#   flint exec ZorinOS -- 'cd ~/Personal/Proyectos/cfire/flint && git pull -q && setsid nohup scripts/linux/battery.sh >~/battery/run.out 2>&1 </dev/null &'
#   flint exec ZorinOS -- 'cat ~/battery/summary'
set -u
cd "$(dirname "$0")/../.."
export PATH=$HOME/.local/bin:$PATH:/usr/sbin
. scripts/env.sh
B="${FLINT_BATTERY_LOGS:-$HOME/battery}"
mkdir -p "$B"
steps="${1:-tests,keychain,cli,server,sync,gui,gui-phone,serve}"
# A keyring of its own: the box's real login.keyring does not open with flint-test.
kr() { local kd; kd=$(mktemp -d); dbus-run-session -- bash -c "printf flint-test | XDG_DATA_HOME=$kd gnome-keyring-daemon --unlock --components=secrets >/dev/null && $1"; local rc=$?; rm -rf "$kd"; return $rc; }
step() {
  local name=$1; shift
  [[ ",$steps," == *",$name,"* ]] || return 0
  local s; s=$(date +%s)
  echo "$(date +%T) start $name" >> "$B/summary"
  "$@" > "$B/$name.log" 2>&1; local rc=$?
  echo "$(date +%T) $name exit=$rc $(( $(date +%s)-s ))s" >> "$B/summary"
}
echo "$(date +%T) battery on $(git log --oneline -1), steps $steps" >> "$B/summary"
step tests  kr "scripts/test.sh src"
step keychain kr "scripts/test.sh src/adapters/keychain"
step cli    kr "scripts/cli-e2e.sh"
step server env FLINT_SERVER_BIN=./build/flint-vault-server scripts/server-e2e.sh
step sync   kr "scripts/sync-e2e.sh"
step gui    env FLINT_E2E_NOBUILD=1 FLINT_E2E_SKIP=phone scripts/gui-e2e.sh
# The phone run keeps the vault server's token in the keychain: on a keyring of its own,
# as inside.sh runs it (milestone 97: without one it failed at *connect the vault*).
step gui-phone kr "FLINT_E2E_NOBUILD=1 FLINT_E2E_ONLY=phone scripts/gui-e2e.sh"
rm -rf "$B/keep-serve"; mkdir -p "$B/keep-serve"
step serve  dbus-run-session -- env FLINT_TEST_PRIVATE_DBUS=1 FLINT_E2E_KEEP="$B/keep-serve" scripts/serve-e2e.sh
echo "$(date +%T) done" >> "$B/summary"
