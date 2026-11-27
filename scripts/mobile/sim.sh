#!/usr/bin/env bash
# The app in the iOS simulator, driven by a script (milestone 5): build it, boot a
# simulator, install, launch, read the app's log, take screenshots of home in both
# themes. No Apple account: the simulator takes cfire's ad-hoc signature.
#
#   scripts/mobile/sim.sh            # → build/mobile/sim/home.{dark,light}.png, app.{dark,light}.log
#   scripts/mobile/sim.sh --keep     # leave the simulator booted (and the app running)
#
# $FLINT_SIM picks the simulator, by name or UDID (default: iPhone 17). One this script
# booted is shut down at the end unless --keep; one already booted is left as it was.
# The status bar is pinned to 10:21, full battery and signal, like the design's screens.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/sim"
app="$root/build/mobile/FlintMobile.app"
bundle_id="dev.flint.mobile"
keep=0
[[ "${1:-}" == "--keep" ]] && keep=1
mkdir -p "$out"

say() { echo "sim: $*"; }
fail() { echo "sim: $*" >&2; exit 1; }

# 1. Build. version.sh writes the core's version first (src/drivers/version/version.cf);
#    the old bundle goes so no file removed from ui/ lingers in it.
"$root/scripts/version.sh" --write >/dev/null
want="$(sed -n 's/^FLINT_VERSION: str = "\(.*\)"$/\1/p' "$root/src/drivers/version/version.cf")"
rm -rf "$app"
(cd "$root/src/drivers/mobile" && cfire build --target ios-sim) | tail -1
[[ -d "$app" ]] || fail "no $app after the build"

# 2. The simulator: by UDID, or the first available device with that name.
sim="${FLINT_SIM:-iPhone 17}"
udid="$(xcrun simctl list devices available -j | python3 -I -c '
import json, sys
want = sys.argv[1]
for runtime, devs in json.load(sys.stdin)["devices"].items():
    for d in devs:
        if want in (d["udid"], d["name"]):
            print(d["udid"], d["state"]); sys.exit(0)
sys.exit(1)' "$sim")" || fail "no available simulator named '$sim' (xcrun simctl list devices available)"
read -r udid state <<<"$udid"
booted_here=0
if [[ "$state" != "Booted" ]]; then
  say "booting $sim ($udid)"
  xcrun simctl boot "$udid"
  booted_here=1
fi
xcrun simctl bootstatus "$udid" -b >/dev/null
cleanup() {
  [[ -n "${console:-}" ]] && kill "$console" 2>/dev/null || true
  if (( !keep )); then
    xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
    (( booted_here )) && xcrun simctl shutdown "$udid" 2>/dev/null || true
  fi
}
trap cleanup EXIT

xcrun simctl status_bar "$udid" override --time 10:21 --batteryState charged --batteryLevel 100 \
  --cellularBars 4 --wifiBars 3 >/dev/null
xcrun simctl install "$udid" "$app"

# 3. Each theme: launch with the console on a file, wait until the page says it has
#    drawn home (the page_ready call), then the screenshot.
status=0
for theme in dark light; do
  log="$out/app.$theme.log"
  xcrun simctl ui "$udid" appearance "$theme"
  xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
  xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  for _ in $(seq 1 60); do
    grep -q "flint-mobile: page ready" "$log" 2>/dev/null && break
    sleep 0.5
  done
  if ! grep -q "flint-mobile: page ready" "$log"; then
    say "$theme: the page never said it was ready (30 s); the app's log:"
    sed 's/^/  /' "$log" >&2
    status=1
  fi
  # The web view paints after the call returns: give the fonts a moment.
  sleep 1
  xcrun simctl io "$udid" screenshot "$out/home.$theme.png" >/dev/null 2>&1
  got="$(sed -n 's/^flint-mobile: version //p' "$log" | tr -d '\r' | head -1)"
  if [[ "$got" == "$want" ]]; then
    say "$theme: version $got from the core, page ready → $out/home.$theme.png"
  else
    say "$theme: the app logged version '$got', version.cf says '$want'" >&2
    status=1
  fi
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
done

xcrun simctl status_bar "$udid" clear
if (( keep )); then
  xcrun simctl launch "$udid" "$bundle_id" >/dev/null
  say "left $sim booted, the app running"
fi
exit $status
