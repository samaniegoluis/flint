#!/usr/bin/env bash
# The app in the iOS simulator, driven by a script (milestone 5): build it, boot a
# simulator, install, launch, read the app's log, take screenshots of home in both
# themes. No Apple account: the simulator takes cfire's ad-hoc signature.
#
#   scripts/mobile/sim.sh            # → build/mobile/sim/home.{dark,light}.png, app.{dark,light}.log
#   scripts/mobile/sim.sh --keep     # leave the simulator booted (and the app running)
#   scripts/mobile/sim.sh --warm     # boot, warm Face ID's prompt once, leave the simulator booted
#   scripts/mobile/sim.sh --shutdown # shut the simulator down (after a line of checks on one boot)
#   scripts/mobile/sim.sh --check signer   # milestone 6: the signing key, behind Face ID
#   scripts/mobile/sim.sh --check crypto   # milestone 7: libsodium, against the Mac's values
#   scripts/mobile/sim.sh --check touch    # milestone 8: the page's gestures under a finger
#   scripts/mobile/sim.sh --check flow     # milestone 9: the approval flow on the core
#   scripts/mobile/sim.sh --check flow-tamper   # milestone 9: a tampered answer refused
#   scripts/mobile/sim.sh --check flow-cancel   # milestone 12: Face ID cancelled, then Allow again
#   scripts/mobile/sim.sh --check ws       # milestone 11: cfire's WebSocket client from iOS
#   scripts/mobile/sim.sh --check relay    # milestone 14: the core's relay client, a paired phone
#   scripts/mobile/sim.sh --check pair     # milestone 16: pairing on the phone, a scripted desktop
#   scripts/mobile/sim.sh --check approve  # milestone 17: a desktop's request allowed behind Face ID
#   scripts/mobile/sim.sh --lang es-MX     # milestone 10: the device in that language for the run
#                                          # (home.<theme>.<tag>.png; Spanish shown for es*, English otherwise)
#   scripts/mobile/sim.sh --lang es-MX --app-lang en   # milestone 108: the app's own setting
#                                          # (B8.5: system, en or es) over the device's; written
#                                          # into the app's data before launch, removed after
#
# `--check signer` launches the app in its signer check mode (src/drivers/mobile/check.cf)
# with the simulator's Face ID enrolled: it answers the first prompt with a matching face
# and checks the signature with openssl (verify-signature.sh), then answers the second
# with a face not recognised, taps the alert's Cancel with AXe (milestone 8), and checks
# that nothing was signed and the signer said `signer_cancelled`.
# → build/mobile/sim/signer.log, faceid.{asking,refused}.png
#
# `--check crypto` launches the app in its crypto check mode (check_crypto.cf): crypto_kx
# key pairs and session keys from fixed seeds, the Mac's sealed envelope opened, one
# sealed for the Mac, all checked by scripts/mobile/envelope.py with the Mac's own
# libsodium (Homebrew's). → build/mobile/sim/crypto.log
#
# `--check touch` launches the app in its touch check mode in each theme and runs
# scripts/mobile/touch.py: real touches through AXe (`brew install cameroncooke/axe/axe`)
# on what the page notes it shows: a pull down that springs back, one that is Later,
# root's hold let go at 1 s and held 2 s, which brings up Face ID; answering it is the
# flow check's (the first prompt after a cold boot can outlast iOS's own 5 s; roadmap).
# → build/mobile/sim/touch.{dark,light}.log, ticket-root.{dark,light}.png
#
# `--check flow` and `--check flow-tamper` launch the app in that check mode (light
# theme) and run touch.py's flow: the Mac's request, 1 h, Allow, the system's Face ID
# answered with the enrolled face. flow: allowed, the command's line arrives, then
# forge's root request held 2 s, Face ID, root for 2 minutes (result-root.light.png), and
# verify-flow.py checks with openssl that the signature verifies over the desktop's
# rebuilt bytes, which are §5.3's but for the expiry. flow-tamper: the fake relay turns
# 1 h into 4 h on the way; refused with bad_signature, the ticket stays, nothing runs,
# and the signature verifies over the 1 h the phone signed, not the 4 h the desktop saw.
# → build/mobile/sim/flow.log, result-flow.light.png; flow-tamper.log, ticket-refused.light.png
# `--check flow-cancel`: Allow, a face not recognised, the alert's Cancel (find-label.py),
# the ticket back to its choice, Allow again, Face ID asked again, allowed. The flow checks
# stream coreauthd into <check>.coreauthd.log, where touch.py counts each Face ID scan.
#
# Every build first runs deps-ios.sh (libsodium for the simulator, kept once built).
#
# $FLINT_SIM picks the simulator, by name or UDID (default: iPhone 17). One this script
# booted is shut down at the end unless --keep; one already booted is left as it was.
# The status bar is pinned to 10:21, full battery and signal, like the design's screens.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/sim"
app="$root/build/mobile/FlintMobile.app"
# A development build: the .dev id, never the release one in build.cf (DM-029).
bundle_id="engineer.samaniego.flint.mobile.dev"
keep=0
warm=0
check=""
lang=""
app_lang=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --keep) keep=1; shift ;;
    --warm) warm=1; keep=1; shift ;;
    --shutdown)
      xcrun simctl shutdown "${FLINT_SIM:-iPhone 17}" 2>/dev/null && echo "sim: ${FLINT_SIM:-iPhone 17} shut down" \
        || echo "sim: ${FLINT_SIM:-iPhone 17} was not booted"
      exit 0 ;;
    --check) check="${2:-}"; shift 2 ;;
    --lang) lang="${2:-}"; shift 2 ;;
    --app-lang) app_lang="${2:-}"; shift 2 ;;
    *) echo "sim: unknown argument $1" >&2; exit 2 ;;
  esac
done
case "$check" in
  ""|signer|crypto|touch|flow|flow-tamper|flow-cancel|ws|relay|pair|approve) ;;
  *) echo "sim: unknown check '$check'" >&2; exit 2 ;;
esac
[[ $warm == 1 && -n "$check" ]] && { echo "sim: --warm takes no --check (warm first, then run the checks)" >&2; exit 2; }
[[ -z "$app_lang" || "$app_lang" == system || "$app_lang" == en || "$app_lang" == es ]] || { echo "sim: --app-lang is system, en or es" >&2; exit 2; }
[[ -z "$app_lang" || -z "$check" ]] || { echo "sim: --app-lang is for the home run, not a --check" >&2; exit 2; }
[[ -z "$lang" || "$lang" =~ ^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$ ]] || { echo "sim: --lang takes a language tag (es-MX, fr)" >&2; exit 2; }
mkdir -p "$out"
if [[ "$check" == touch || "$check" == signer || "$check" == flow* || $warm == 1 ]]; then
  command -v axe >/dev/null || { echo "sim: --check $check taps with AXe: brew install cameroncooke/axe/axe" >&2; exit 2; }
fi

say() { echo "sim: $*"; }
fail() { echo "sim: $*" >&2; exit 1; }

# 1. Build. version.sh writes the core's version first (src/drivers/version/version.cf);
#    the old bundle goes so no file removed from ui/ lingers in it.
"$root/scripts/version.sh" --write >/dev/null
want="$(sed -n 's/^\(pub \)\{0,1\}FLINT_VERSION: str = "\(.*\)"$/\2/p' "$root/src/drivers/version/version.cf")"
#    cxx.sh works around cfire's quoted iOS sysroot (CFI-002), links the simulator's
#    entitlements, its keychain group, into the binary (CFI-003), and adds libsodium's
#    flags from pkgconfig/ios-sim, which cfire leaves out for iOS (CFI-004).
"$root/scripts/mobile/deps-ios.sh" | grep -v '(built)$' || true
rm -rf "$app"
(cd "$root/src/drivers/mobile" &&
  CFIRE_CXX="$root/scripts/mobile/cxx.sh" \
  FLINT_MOBILE_ENTITLEMENTS="$root/src/drivers/mobile/sim.entitlements" \
  FLINT_MOBILE_PKGS=libsodium PKG_CONFIG_PATH="" \
  PKG_CONFIG_LIBDIR="$root/src/adapters/pkgconfig/ios-sim" \
  cfire build --target ios-sim --bundle-id "$bundle_id") | tail -1
[[ -d "$app" ]] || fail "no $app after the build"
[[ "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" == "$bundle_id" ]] \
  || fail "the app's bundle id is not $bundle_id (cfire build --bundle-id)"
[[ "$(plutil -extract CFBundleIcons.CFBundlePrimaryIcon.CFBundleIconName raw "$app/Info.plist" 2>/dev/null)" == "AppIcon" && -f "$app/Assets.car" ]] \
  || fail "the app has no icon: no CFBundleIcons primary AppIcon or no Assets.car (build.cf, Icon)"
otool -s __TEXT __entitlements "$app/FlintMobile" | grep -q "Contents of" \
  || fail "the app has no entitlements section (cxx.sh, CFI-003)"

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

# The device's language (milestone 10): with --lang, the simulator's own setting
# (AppleLanguages in the global domain, as Settings › Language writes it) for this run,
# and what was there put back at the end.
glob() { xcrun simctl spawn "$udid" defaults "$@"; }
if [[ -n "$lang" ]]; then
  old_langs="$(glob read -g AppleLanguages 2>/dev/null | tr -d ' \n()"' | tr ',' ' ' || true)"
  restore_lang() {
    if [[ -n "$old_langs" ]]; then
      # shellcheck disable=SC2086
      glob write -g AppleLanguages -array $old_langs
    else
      glob delete -g AppleLanguages 2>/dev/null || true
    fi
  }
  trap 'restore_lang; cleanup' EXIT
  glob write -g AppleLanguages -array "$lang"
  say "device language $lang (was ${old_langs:-unset})"
fi

xcrun simctl status_bar "$udid" override --time 10:21 --batteryState charged --batteryLevel 100 \
  --cellularBars 4 --wifiBars 3 >/dev/null
xcrun simctl install "$udid" "$app"

bio() { xcrun simctl spawn "$udid" notifyutil "$@"; }
# Enrols Face ID, and waits until the simulator says it is.
enrol_face() {
  for _ in $(seq 1 20); do
    bio -s com.apple.BiometricKit.enrollmentChanged 1 >/dev/null
    bio -p com.apple.BiometricKit.enrollmentChanged >/dev/null
    bio -g com.apple.BiometricKit.enrollmentChanged | grep -q ' 1$' && break
    sleep 0.5
  done
  bio -g com.apple.BiometricKit.enrollmentChanged | grep -q ' 1$' || fail "Face ID did not enrol in the simulator"
}

# Face ID's first prompt after a boot (milestone 102). iOS's own Face ID prompt is slow to
# come up the first time after the simulator boots: past iOS's own 5 s coreauthd gives up
# ("UI activation timed out", LA -1000) and the app's answer is refused
# (signer_unavailable); every prompt after it comes up at once. So the prompt is warmed
# here, once per boot, before any check that asks for Face ID: the app's signer mode is
# launched until coreauthd scans (at most three launches), shown a matching face, and
# stopped. Its throwaway key stays until the signer check's create replaces it. A line of
# checks boots and warms once (`--warm`), runs each check on that boot and ends with
# `--shutdown`; a check run alone on a simulator it boots itself warms it first.
warm_faceid() {
  enrol_face
  local wlog="$out/warm.log" wscans="$out/warm.coreauthd.log" wcon wstream n
  xcrun simctl spawn "$udid" log stream --style compact --level debug \
    --predicate 'process == "coreauthd" OR process == "LocalAuthenticationUIService"' >"$wscans" 2>&1 &
  wstream=$!
  for n in 1 2 3; do
    SIMCTL_CHILD_FLINT_MOBILE_CHECK=signer \
      xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$wlog" 2>&1 &
    wcon=$!
    for _ in $(seq 1 90); do
      grep -q "MechanismPearl.*will start matching" "$wscans" 2>/dev/null && break
      grep -q "flint-mobile: signer check failed" "$wlog" 2>/dev/null && break
      sleep 0.5
    done
    if grep -q "MechanismPearl.*will start matching" "$wscans" 2>/dev/null; then
      bio -p com.apple.BiometricKit_Sim.pearl.match >/dev/null
      sleep 2
      kill "$wcon" 2>/dev/null || true; wait "$wcon" 2>/dev/null || true
      xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
      kill "$wstream" 2>/dev/null || true; wait "$wstream" 2>/dev/null || true
      say "Face ID warmed: its prompt scanned on launch $n"
      return 0
    fi
    say "diag: Face ID's warm-up, launch $n: no scan; app: $(grep 'signer check failed' "$wlog" | tr -d '\r' | head -1); coreauthd: $(grep -o 'UI activation timed out[^"]*' "$wscans" | head -1)"
    kill "$wcon" 2>/dev/null || true; wait "$wcon" 2>/dev/null || true
    xcrun simctl terminate "$udid" "$bundle_id" 2>/dev/null || true
  done
  kill "$wstream" 2>/dev/null || true; wait "$wstream" 2>/dev/null || true
  fail "Face ID's prompt never scanned in three launches: $wscans"
}
if (( warm )) || { (( booted_here )) && [[ "$check" == signer || "$check" == flow* || "$check" == approve ]]; }; then
  warm_faceid
fi
if (( warm )); then
  say "the simulator stays booted for the checks; end with scripts/mobile/sim.sh --shutdown"
  exit 0
fi

# The flow checks (milestone 9), in place of the screenshots.
if [[ "$check" == flow* ]]; then
  enrol_face
  log="$out/$check.log"
  rm -f "$log"
  xcrun simctl ui "$udid" appearance light
  # Each Face ID prompt's scan, for touch.py (flow-cancel counts them: rule 9's timeline).
  scans="$out/$check.coreauthd.log"
  xcrun simctl spawn "$udid" log stream --style compact --level debug \
    --predicate 'process == "coreauthd" OR process == "LocalAuthenticationUIService"' >"$scans" 2>&1 &
  streamer=$!
  SIMCTL_CHILD_FLINT_MOBILE_CHECK="$check" \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  status=0
  python3 -I "$root/scripts/mobile/touch.py" "$udid" "$log" "$out" light "$check" || status=1
  kill "$streamer" 2>/dev/null || true
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  xcrun simctl status_bar "$udid" clear
  if (( status == 0 )); then
    python3 -I "$root/scripts/mobile/verify-flow.py" "$check" "$log" "$out" || status=1
  else
    say "$check: the app's last lines:"; grep '^flint-mobile: \(flow\|signing\)' "$log" | tail -12 | sed 's/^/  /' >&2
  fi
  exit $status
fi

# The WebSocket check (milestone 11), in place of the screenshots: the app's cfire client
# against an echo server on the Mac's loopback (which the simulator shares), the same under
# TLS with a throwaway self-signed certificate, and flint-vault-server's relay route,
# which must refuse it (no Authorization, CF-213). check_ws.cf logs each step.
if [[ "$check" == ws ]]; then
  log="$out/ws.log"
  rm -f "$log"
  wtmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sim-ws.XXXXXX")"
  wpids=()
  ws_cleanup() {
    for p in "${wpids[@]+"${wpids[@]}"}"; do kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true; done
    rm -rf "$wtmp"; cleanup
  }
  trap ws_cleanup EXIT
  free_port() { python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 -subj /CN=127.0.0.1 \
    -keyout "$wtmp/key.pem" -out "$wtmp/cert.pem" 2>/dev/null
  p_plain="$(free_port)"; p_tls="$(free_port)"; p_relay="$(free_port)"
  python3 -I "$root/scripts/mobile/ws-echo-server.py" "$p_plain" >"$wtmp/plain.log" 2>&1 & wpids+=($!)
  python3 -I "$root/scripts/mobile/ws-echo-server.py" "$p_tls" --cert "$wtmp/cert.pem" --key "$wtmp/key.pem" >"$wtmp/tls.log" 2>&1 & wpids+=($!)
  (cd "$root" && source scripts/env.sh && cfire build flint-vault-server >/dev/null 2>&1) || fail "ws: flint-vault-server did not build"
  FLINT_VAULT_TOKEN="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')" \
    FLINT_VAULT_LISTEN="127.0.0.1:$p_relay" FLINT_VAULT_DATA="$wtmp/data" \
    "$root/build/flint-vault-server" serve >"$wtmp/relay.log" 2>&1 & wpids+=($!)
  for _ in $(seq 50); do
    grep -qs listening "$wtmp/plain.log" && grep -qs listening "$wtmp/tls.log" && grep -qs listening "$wtmp/relay.log" && break
    sleep 0.1
  done
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=ws \
    SIMCTL_CHILD_FLINT_MOBILE_WS_URL="ws://127.0.0.1:$p_plain/v1/relay/ws" \
    SIMCTL_CHILD_FLINT_MOBILE_WSS_URL="wss://127.0.0.1:$p_tls/v1/relay/ws" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_URL="ws://127.0.0.1:$p_relay/v1/relay/ws" \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  for _ in $(seq 1 80); do
    grep -q "flint-mobile: ws check done" "$log" 2>/dev/null && break
    sleep 0.5
  done
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  xcrun simctl status_bar "$udid" clear
  grep -q "flint-mobile: ws check done" "$log" || { say "ws: the check did not finish (40 s); the app's log:"; sed 's/^/  /' "$log" >&2; exit 1; }
  grep '^flint-mobile: ws ' "$log" | tr -d '\r' | sed 's/^flint-mobile: /  /'
  status=0
  grep -q "ws plain recv 2: probe 2 from plain" "$log" && grep -q "ws plain held: .*open true" "$log" \
    && say "ws: plain ws:// connects and holds" || { say "ws: plain ws:// did not hold" >&2; status=1; }
  grep -q "ws relay connect: failed" "$log" && grep -q " 401 " "$wtmp/relay.log" \
    && say "ws: the relay refused cfire's client at the upgrade (401: no Authorization, CF-213)" \
    || { say "ws: the relay did not refuse the client" >&2; status=1; }
  # TLS from iOS (CFI-008): cfire's TLS loads OpenSSL with dlopen from the Mac's paths.
  if grep -q "ws tls recv 2: probe 2 from tls" "$log"; then
    say "ws: wss:// connects and holds"
  else
    say "ws: wss:// fails on iOS: $(sed -n 's/^flint-mobile: ws tls connect: //p' "$log" | tr -d '\r' | head -1)"
  fi
  exit "$status"
fi

# The relay check (milestone 14), in place of the screenshots: the app as a paired phone,
# the core's relay client over URLSessionWebSocketTask (check_relay.cf). On the Mac's
# loopback: flint-vault-server with a device paired through the routes (relay-pair.sh)
# and the desktop's end (link-check, FLINT_LINK_ROLE=desktop); two TLS echo servers, one
# whose throwaway CA this script adds to the simulator's trust store (a day's validity,
# its key deleted with the run; `simctl` cannot take a root back out) and one it does
# not. FLINT_MOBILE_RELAY_REMOTE=https://… adds a real server opened with a token that is
# no one's (one bad token in its gate); its host is never printed.
if [[ "$check" == relay ]]; then
  log="$out/relay.log"
  desk_log="$out/relay.desktop.log"
  rm -f "$log" "$desk_log"
  rtmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sim-relay.XXXXXX")"
  rpids=()
  relay_cleanup() {
    for p in "${rpids[@]+"${rpids[@]}"}"; do kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true; done
    rm -rf "$rtmp"; cleanup
  }
  trap relay_cleanup EXIT
  free_port() { python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
  (cd "$root" && source scripts/env.sh && cfire build flint-vault-server >/dev/null 2>&1) || fail "relay: flint-vault-server did not build"
  (cd "$root/scripts/mobile/link-check" && source "$root/scripts/env.sh" && cfire build >/dev/null 2>&1) || fail "relay: link-check did not build"
  # A CA and a leaf for 127.0.0.1 (iOS wants a SAN and serverAuth), and an untrusted one.
  # RSA: `simctl keychain add-root-cert` refuses an EC root (-50, Xcode 27).
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=Flint relay check CA" \
    -addext basicConstraints=critical,CA:TRUE -addext keyUsage=critical,keyCertSign \
    -keyout "$rtmp/ca.key" -out "$rtmp/ca.pem" 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -subj /CN=127.0.0.1 \
    -keyout "$rtmp/leaf.key" -out "$rtmp/leaf.csr" 2>/dev/null
  printf 'subjectAltName=IP:127.0.0.1\nextendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature,keyEncipherment\n' >"$rtmp/leaf.ext"
  openssl x509 -req -in "$rtmp/leaf.csr" -CA "$rtmp/ca.pem" -CAkey "$rtmp/ca.key" -CAcreateserial -CAserial "$rtmp/ca.srl" -days 1 \
    -extfile "$rtmp/leaf.ext" -out "$rtmp/leaf.pem" 2>/dev/null
  cat "$rtmp/leaf.pem" "$rtmp/ca.pem" >"$rtmp/chain.pem"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 -subj /CN=127.0.0.1 \
    -addext subjectAltName=IP:127.0.0.1 -keyout "$rtmp/other.key" -out "$rtmp/other.pem" 2>/dev/null
  rm -f "$rtmp/ca.key"
  xcrun simctl keychain "$udid" add-root-cert "$rtmp/ca.pem"
  p_relay="$(free_port)"; p_tls="$(free_port)"; p_other="$(free_port)"
  token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
  machine="$(python3 -I -c 'import secrets; print(secrets.token_hex(16))')"
  mkdir -p "$rtmp/data"
  FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$p_relay" FLINT_VAULT_DATA="$rtmp/data" \
    FLINT_VAULT_RELAY_PING_MS=1000 "$root/build/flint-vault-server" serve >"$rtmp/relay.log" 2>&1 & rpids+=($!)
  python3 -I "$root/scripts/mobile/ws-echo-server.py" "$p_tls" --cert "$rtmp/chain.pem" --key "$rtmp/leaf.key" >"$rtmp/tls.log" 2>&1 & rpids+=($!)
  python3 -I "$root/scripts/mobile/ws-echo-server.py" "$p_other" --cert "$rtmp/other.pem" --key "$rtmp/other.key" >"$rtmp/other.log" 2>&1 & rpids+=($!)
  for _ in $(seq 50); do
    grep -qs listening "$rtmp/relay.log" && grep -qs listening "$rtmp/tls.log" && grep -qs listening "$rtmp/other.log" && break
    sleep 0.1
  done
  base="http://127.0.0.1:$p_relay"
  FLINT_RELAY_TOKEN="$token" "$root/scripts/mobile/relay-pair.sh" "$base" "$machine" "$rtmp/pair" || fail "relay: pairing failed"
  device="$(cat "$rtmp/pair/device")"
  FLINT_LINK_ROLE=desktop FLINT_LINK_BASE="$base" FLINT_LINK_TOKEN="$token" FLINT_LINK_MACHINE="$machine" \
    FLINT_LINK_DEVICE="$device" "$root/build/mobile/link-check" >"$desk_log" 2>&1 &
  desk_pid=$!; rpids+=($desk_pid)
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=relay \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_BASE="$base" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_PHONE="$(cat "$rtmp/pair/phone-token")" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_MACHINE="$machine" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_DEVICE="$device" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_TLS_URL="wss://127.0.0.1:$p_tls/v1/relay/ws" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_UNTRUSTED_URL="wss://127.0.0.1:$p_other/v1/relay/ws" \
    SIMCTL_CHILD_FLINT_MOBILE_RELAY_REMOTE="${FLINT_MOBILE_RELAY_REMOTE:-}" \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  for _ in $(seq 1 180); do
    grep -q "flint-mobile: relay check done" "$log" 2>/dev/null && break
    sleep 0.5
  done
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  desk_status=0
  wait "$desk_pid" || desk_status=$?
  xcrun simctl status_bar "$udid" clear
  grep -q "flint-mobile: relay check done" "$log" || { say "relay: the check did not finish (90 s); the app's log:"; sed 's/^/  /' "$log" >&2; cat "$desk_log" >&2; exit 1; }
  remote="${FLINT_MOBILE_RELAY_REMOTE:-}"
  # The app's lines, the remote server's host left out.
  grep '^flint-mobile: relay ' "$log" | tr -d '\r' | sed 's/^flint-mobile: /  /'
  sed 's/^/  desktop: /' "$desk_log"
  status=0
  rcheck() {  # <what> <pattern in the app's log>
    if grep -q "$2" "$log"; then say "relay: $1"; else say "relay: NOT $1" >&2; status=1; fi
  }
  rcheck "the phone connects with its device token (ws:// on loopback)" "flint-mobile: relay connect: connected"
  rcheck "it is told its machine is online" "flint-mobile: relay machine online: true"
  rcheck "it opens the desktop's sealed hello (the core, libsodium)" 'flint-mobile: relay opened m2p 1: {"type":"hello","name":"link-check"}'
  rcheck "it seals its reply" "flint-mobile: relay sent p2m: 1"
  rcheck "wss:// through the system's TLS carries a frame" "flint-mobile: relay tls trusted: open, echo text probe from tls trusted"
  rcheck "an untrusted certificate is refused as tls" "flint-mobile: relay tls untrusted: tls"
  if [[ -n "$remote" ]]; then
    rcheck "the real server refuses a token that is no one's, and the client stops" "flint-mobile: relay remote: stopped refused 401"
  else
    say "relay: the real server not tried (FLINT_MOBILE_RELAY_REMOTE unset)"
  fi
  [[ $desk_status -eq 0 ]] && say "relay: the desktop's end passed" || { say "relay: the desktop's end failed" >&2; status=1; }
  if grep -qE "$token|$(cat "$rtmp/pair/phone-token")" "$log" "$rtmp/relay.log"; then
    say "relay: a token is in a log" >&2; status=1
  fi
  if [[ $status -ne 0 ]]; then
    say "relay: the server's relay lines (rule 9: read before rerunning)"
    grep -E 'relay|/v1/relay' "$rtmp/relay.log" | grep -v PREFER-ENUM >&2 || true
  fi
  exit "$status"
fi

# The pairing check (milestone 16), in place of the screenshots: the app pairs as a phone
# (check_pair.cf) with a scripted desktop (pair-desk.py) through flint-vault-server on
# the Mac's loopback. Two machines are paired (the codes compared on both ends, then the
# desktop confirms and sends its hello over the relay), a third is ended by the desktop
# as *They don't match*, and four links are refused before any key is made: not a link,
# a newer version, one that ran out, one to a server that is not https. Then the first
# machine is paired again while it is online on a socket the app already holds (the fix
# after milestone 105's owner check): the older pairing tells it `unpair` on that socket,
# and goes once the desktop removes its device.
if [[ "$check" == pair ]]; then
  log="$out/pair.log"
  desk_log="$out/pair.desktop.log"
  rm -f "$log" "$desk_log"
  ptmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sim-pair.XXXXXX")"
  ppids=()
  pair_cleanup() {
    for p in "${ppids[@]+"${ppids[@]}"}"; do kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true; done
    rm -rf "$ptmp"; cleanup
  }
  trap pair_cleanup EXIT
  free_port() { python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
  (cd "$root" && source scripts/env.sh && cfire build flint-vault-server >/dev/null 2>&1) || fail "pair: flint-vault-server did not build"
  p_relay="$(free_port)"
  token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
  export FLINT_RELAY_TOKEN="$token"
  mkdir -p "$ptmp/data"
  FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$p_relay" FLINT_VAULT_DATA="$ptmp/data" \
    FLINT_VAULT_RELAY_PING_MS=1000 "$root/build/flint-vault-server" serve >"$ptmp/relay.log" 2>&1 & ppids+=($!)
  for _ in $(seq 50); do grep -qs listening "$ptmp/relay.log" && break; sleep 0.1; done
  base="http://127.0.0.1:$p_relay"
  desk() { python3 -I "$root/scripts/mobile/pair-desk.py" "$@"; }
  for n in 1 2 3; do desk link "$base" "$ptmp/desk$n.json" >"$ptmp/link$n" || fail "pair: the desktop's link $n"; done
  desk link "$base" "$ptmp/desk4.json" "$ptmp/desk1.json" >"$ptmp/link4" || fail "pair: the desktop's link again"
  bad="$(python3 -I - "$base" "$(cat "$ptmp/link1")" <<'PY'
import base64, json, sys, time
base, link = sys.argv[1], sys.argv[2]
b64 = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")
pl = json.loads(base64.urlsafe_b64decode(link[13:] + "=" * (-len(link[13:]) % 4)))
old = dict(pl, e=int(time.time() * 1000) - 1000)
plain = dict(pl, u="http://sync.example.dev")
print("|".join(["hello there", "flint-pair:2:" + link[13:], "flint-pair:1:" + b64(json.dumps(old).encode()),
                "flint-pair:1:" + b64(json.dumps(plain).encode())]))
PY
)"
  # The desktop's side, one machine at a time: the offer opened and its code compared
  # with the one the app printed, then confirmed (1, 2) or ended as a mismatch (3).
  desk_run() {
    local labels=(first second third) n code app_code i
    for n in 1 2 3; do
      code="$(desk offer "$ptmp/desk$n.json" | python3 -I -c 'import json,sys; print(json.load(sys.stdin)["code"])')" || { echo "desktop: no offer $n"; return 1; }
      app_code=""
      for i in $(seq 40); do
        app_code="$(grep "flint-mobile: pair ${labels[$((n-1))]} code: " "$log" 2>/dev/null | tr -d '\r' | sed 's/.*code: //' | head -1)"
        [[ -n "$app_code" ]] && break
        sleep 0.25
      done
      echo "desktop: ${labels[$((n-1))]} code $code, the phone's $app_code"
      [[ "$code" == "$app_code" ]] || { echo "desktop: the codes differ"; return 1; }
      if [[ $n -eq 3 ]]; then desk end "$ptmp/desk$n.json" mismatch; else desk end "$ptmp/desk$n.json" match; fi
    done
    desk again "$ptmp/desk1.json" "$ptmp/desk4.json" "$log"
  }
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=pair \
    SIMCTL_CHILD_FLINT_MOBILE_PAIR_LINK="$(cat "$ptmp/link1")" \
    SIMCTL_CHILD_FLINT_MOBILE_PAIR_LINK2="$(cat "$ptmp/link2")" \
    SIMCTL_CHILD_FLINT_MOBILE_PAIR_LINK3="$(cat "$ptmp/link3")" \
    SIMCTL_CHILD_FLINT_MOBILE_PAIR_AGAIN="$(cat "$ptmp/link4")" \
    SIMCTL_CHILD_FLINT_MOBILE_PAIR_BAD="$bad" \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  desk_run >"$desk_log" 2>&1 &
  desk_pid=$!; ppids+=($desk_pid)
  for _ in $(seq 1 480); do
    grep -q "flint-mobile: pair check done" "$log" 2>/dev/null && break
    sleep 0.5
  done
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  desk_status=0
  wait "$desk_pid" || desk_status=$?
  grep '^flint-mobile: \(pair\|link\) ' "$log" | tr -d '\r' | sed 's/^flint-mobile: /  /'
  sed 's/^/  /' "$desk_log"
  grep -q "flint-mobile: pair check done" "$log" || { say "pair: the check did not finish (240 s)"; exit 1; }
  status=0
  pcheck() {  # <what> <pattern in the app's log>
    if grep -q "$2" "$log"; then say "pair: $1"; else say "pair: NOT $1" >&2; status=1; fi
  }
  pcheck "a text that is not a link is refused" "flint-mobile: pair bad refused: not_a_link"
  pcheck "a newer version is refused" "flint-mobile: pair bad refused: newer"
  pcheck "a link that ran out is refused" "flint-mobile: pair bad refused: expired"
  pcheck "a server that is not https is refused" "flint-mobile: pair bad refused: insecure"
  pcheck "no pairing is kept for a refused link" "flint-mobile: pair pairings after the bad links: 0"
  pcheck "the first machine pairs once the desktop confirms" "flint-mobile: pair first state: active"
  pcheck "its hello arrives over the relay, its key verified" "flint-mobile: pair first hello: pair-desk .* · macOS 27 · key"
  pcheck "the second machine pairs with its own keys" "flint-mobile: pair second state: active"
  pcheck "it takes the next colour" "flint-mobile: pair second colour: forge"
  pcheck "its hello arrives too" "flint-mobile: pair second hello: pair-desk"
  pcheck "the desktop's They don't match ends the third" "flint-mobile: pair third state: ended"
  pcheck "nothing of it is kept" "flint-mobile: pair third kept: false"
  pcheck "its signing key is deleted" "flint-mobile: pair third key deleted: true"
  pcheck "the first machine is online before it is paired again" "flint-mobile: pair again first online before: true"
  pcheck "paired again once the desktop confirms" "flint-mobile: pair again state: active"
  pcheck "the older pairing is leaving" "flint-mobile: pair again old state: leaving"
  pcheck "it tells its machine unpair on the socket already up" "flint-mobile: link told .* to unpair the pairing replaced"
  if grep -q "flint-mobile: link connected .* (leaving)" "$log"; then
    say "pair: NOT without a reconnect: the older pairing's socket was opened again" >&2; status=1
  else
    say "pair: without a reconnect"
  fi
  pcheck "the older pairing goes once its device is removed" "flint-mobile: pair again old gone: true"
  pcheck "the new one stays" "flint-mobile: pair again new kept: true"
  pcheck "two pairings are kept, active" "flint-mobile: pair pairings kept: 2"
  [[ $desk_status -eq 0 ]] && say "pair: the desktop's end passed, the codes equal on both" || { say "pair: the desktop's end failed" >&2; status=1; }
  if grep -qF "$token" "$log" "$ptmp/relay.log" || grep -q "flint-pair:" "$log"; then
    say "pair: a token or a link is in a log" >&2; status=1
  fi
  if [[ $status -ne 0 ]]; then
    say "pair: the server's relay lines (rule 9: read before rerunning)"
    grep -E 'relay|/v1/relay' "$ptmp/relay.log" | grep -v PREFER-ENUM >&2 || true
  fi
  exit "$status"
fi

# The approve check (mobile milestone 17), in place of the screenshots: the app pairs with
# a scripted desktop (pair-desk.py approve) through a flint-vault-server on loopback, which
# sends a request over the real relay; the app allows it for an hour behind the
# simulator's Face ID (answered with the enrolled face once it scans), the desktop checks
# the signature with openssl over §5.2's bytes rebuilt from its own request, and answers;
# a second request is denied; a third goes from the phone when the desktop goes offline.
# → build/mobile/sim/approve.log, approve.desktop.log
if [[ "$check" == approve ]]; then
  log="$out/approve.log"
  desk_log="$out/approve.desktop.log"
  rm -f "$log" "$desk_log"
  enrol_face
  atmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sim-approve.XXXXXX")"
  apids=()
  approve_cleanup() {
    for p in "${apids[@]+"${apids[@]}"}"; do kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true; done
    rm -rf "$atmp"; cleanup
  }
  trap approve_cleanup EXIT
  free_port() { python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
  (cd "$root" && source scripts/env.sh && cfire build flint-vault-server >/dev/null 2>&1) || fail "approve: flint-vault-server did not build"
  a_relay="$(free_port)"
  token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
  export FLINT_RELAY_TOKEN="$token"
  mkdir -p "$atmp/data"
  FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$a_relay" FLINT_VAULT_DATA="$atmp/data" \
    FLINT_VAULT_RELAY_PING_MS=1000 "$root/build/flint-vault-server" serve >"$atmp/relay.log" 2>&1 & apids+=($!)
  for _ in $(seq 50); do grep -qs listening "$atmp/relay.log" && break; sleep 0.1; done
  desk() { python3 -I "$root/scripts/mobile/pair-desk.py" "$@"; }
  desk link "http://127.0.0.1:$a_relay" "$atmp/desk.json" >"$atmp/link" || fail "approve: the desktop's link"
  approve_desk() {
    local code app_code i
    code="$(desk offer "$atmp/desk.json" | python3 -I -c 'import json,sys; print(json.load(sys.stdin)["code"])')" || { echo "desktop: no offer"; return 1; }
    for i in $(seq 40); do
      app_code="$(grep "flint-mobile: pair first code: " "$log" 2>/dev/null | tr -d '\r' | sed 's/.*code: //' | head -1)"
      [[ -n "$app_code" ]] && break
      sleep 0.25
    done
    [[ "$code" == "$app_code" ]] || { echo "desktop: the codes differ ($code, $app_code)"; return 1; }
    desk approve "$atmp/desk.json"
  }
  scans="$out/approve.coreauthd.log"
  xcrun simctl spawn "$udid" log stream --style compact --level debug \
    --predicate 'process == "coreauthd" OR process == "LocalAuthenticationUIService"' >"$scans" 2>&1 &
  apids+=($!)
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=approve SIMCTL_CHILD_FLINT_MOBILE_PAIR_LINK="$(cat "$atmp/link")" \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  approve_desk >"$desk_log" 2>&1 &
  desk_pid=$!; apids+=($desk_pid)
  # Face ID once the app asks and coreauthd scans (the signer check's wait, rule 9).
  for _ in $(seq 1 120); do grep -q "flint-mobile: approve asking" "$log" 2>/dev/null && break; sleep 0.5; done
  if grep -q "flint-mobile: approve asking" "$log"; then
    for _ in $(seq 1 60); do grep -q "MechanismPearl.*will start matching" "$scans" 2>/dev/null && break; sleep 0.5; done
    grep -q "MechanismPearl.*will start matching" "$scans" || say "approve: Face ID never started scanning (30 s)" >&2
    bio -p com.apple.BiometricKit_Sim.pearl.match >/dev/null
  fi
  for _ in $(seq 1 400); do grep -q "flint-mobile: approve check done" "$log" 2>/dev/null && break; sleep 0.5; done
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  desk_status=0
  wait "$desk_pid" || desk_status=$?
  grep '^flint-mobile: \(approve\|pair\|link\) ' "$log" | tr -d '\r' | sed 's/^flint-mobile: /  /'
  sed 's/^/  /' "$desk_log"
  grep -q "flint-mobile: approve check done" "$log" || { say "approve: the check did not finish (200 s)"; exit 1; }
  status=0
  acheck() {  # <what> <pattern> <file>
    if grep -q "$2" "$3"; then say "approve: $1"; else say "approve: NOT $1" >&2; status=1; fi
  }
  acheck "the desktop's request reaches the phone as it was sent" "approve request: exec on prod-api-01 via bastion as luis: ls -la /srv/app logs" "$log"
  acheck "the phone's allow is signed and verifies on the desktop" "desk: answer allow=True duration=1h signature=verifies" "$desk_log"
  acheck "the same signature does not stand for until locked" "desk: the signature over until locked does not verify" "$desk_log"
  acheck "the phone reads the desktop's answered" "approve answered: ok, grant 1h on prod-api-01 by phone" "$log"
  acheck "a deny goes unsigned" "desk: second answer allow=False sig=none" "$desk_log"
  acheck "and is answered" "approve denied: ok" "$log"
  acheck "a request closed on the desktop leaves the phone" "approve then waiting: 0" "$log"
  acheck "a new one shows while the desktop is online" "approve third shown: 1" "$log"
  acheck "and not once the desktop is offline" "approve offline: online false, shown 0" "$log"
  acheck "the machine reads work while a command runs (milestone 106)" "approve state work: work" "$log"
  acheck "lock with how long an agent has waited" "approve state lock: lock, waiting 6[0-9] s" "$log"
  acheck "and idle once open" "approve state idle: idle" "$log"
  acheck "the phone reads the machine's log, with who approved (milestone 107)" "approve log: 1 of 1, git status, approved by this phone" "$log"
  acheck "the desktop is asked for a day's window" "desk: log query from=True outcomes=any limit=50" "$desk_log"
  acheck "a grant's live view opens on its page" "approve live page: 1 earlier" "$log"
  acheck "and a line streams in as it starts" "approve live line: g1: git pull --ff-only running" "$log"
  acheck "the live view ends with live_stop" "desk: live view g1, then live_stop" "$desk_log"
  acheck "a machine just gone keeps its last state" "approve away: idle" "$log"
  acheck "and reads off after 30 s" "approve off: off" "$log"
  [[ $desk_status -eq 0 ]] || { say "approve: the desktop's end failed" >&2; status=1; }
  if grep -qF "$token" "$log" "$atmp/relay.log" || grep -q "flint-pair:" "$log"; then
    say "approve: a token or a link is in a log" >&2; status=1
  fi
  if [[ $status -ne 0 ]]; then
    say "approve: the server's relay lines (rule 9: read before rerunning)"
    grep -E 'relay|/v1/relay' "$atmp/relay.log" | grep -v PREFER-ENUM >&2 || true
  fi
  exit "$status"
fi

# The crypto check (milestone 7), in place of the screenshots.
if [[ "$check" == crypto ]]; then
  log="$out/crypto.log"
  rm -f "$log"
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=crypto \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  for _ in $(seq 1 80); do
    grep -q "flint-mobile: crypto check done\|crypto check failed" "$log" 2>/dev/null && break
    sleep 0.5
  done
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
  xcrun simctl status_bar "$udid" clear
  if ! grep -q "flint-mobile: crypto check done" "$log"; then
    say "crypto: the check did not finish (40 s); the app's log:"; sed 's/^/  /' "$log" >&2; exit 1
  fi
  say "crypto: $(sed -n 's/^flint-mobile: crypto \(libsodium .*\)$/\1/p' "$log" | tr -d '\r' | head -1) in the app"
  python3 -I "$root/scripts/mobile/envelope.py" verify "$log" || exit 1
  exit 0
fi

# The touch check (milestone 8), in place of the screenshots: each theme, a fresh app.
if [[ "$check" == touch ]]; then
  enrol_face
  status=0
  for theme in dark light; do
    log="$out/touch.$theme.log"
    rm -f "$log"
    xcrun simctl ui "$udid" appearance "$theme"
    SIMCTL_CHILD_FLINT_MOBILE_CHECK=touch \
      xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
    console=$!
    python3 -I "$root/scripts/mobile/touch.py" "$udid" "$log" "$out" "$theme" || status=1
    kill "$console" 2>/dev/null || true
    wait "$console" 2>/dev/null || true
    console=
  done
  xcrun simctl status_bar "$udid" clear
  exit $status
fi

# The signer check (milestone 6), in place of the screenshots.
if [[ "$check" == signer ]]; then
  log="$out/signer.log"
  rm -f "$log"
  enrol_face
  # Waits up to $2 seconds for a line in the log.
  wait_line() {
    for _ in $(seq 1 $(( $2 * 2 ))); do
      grep -q "$1" "$log" 2>/dev/null && return 0
      sleep 0.5
    done
    return 1
  }
  # Face ID is shown a face only once it is scanning: coreauthd logs `will start
  # matching` then. Sent before (a cold boot brings the prompt up slowly), the face is
  # lost and the prompt waits for ever. The stream takes all of coreauthd's and the
  # prompt's lines, so a prompt that never scanned says why (rule 9, 2026-11-29).
  scans="$out/signer.coreauthd.log"
  xcrun simctl spawn "$udid" log stream --style compact --level debug \
    --predicate 'process == "coreauthd" OR process == "LocalAuthenticationUIService"' >"$scans" 2>&1 &
  streamer=$!
  wait_scan() {  # <how many scans so far> <seconds>
    for _ in $(seq 1 $(( $2 * 2 ))); do
      (( $(grep -c "MechanismPearl.*will start matching" "$scans" 2>/dev/null || true) > $1 )) && return 0
      sleep 0.5
    done
    return 1
  }
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_FLINT_MOBILE_CHECK=signer \
    xcrun simctl launch --console-pty --terminate-running-process "$udid" "$bundle_id" >"$log" 2>&1 &
  console=$!
  status=0
  if ! wait_line "flint-mobile: signer asking: allow" 40; then
    say "signer: the check never asked (40 s); the app's log:"; sed 's/^/  /' "$log" >&2; exit 1
  fi
  wait_scan 0 30 || { say "signer: Face ID never started scanning (30 s); coreauthd:" >&2
    grep -E "returned Error|timed out|showUI result" "$scans" | cut -c1-220 | head -5 | sed 's/^/  /' >&2; exit 1; }
  xcrun simctl io "$udid" screenshot "$out/faceid.asking.png" >/dev/null 2>&1
  bio -p com.apple.BiometricKit_Sim.pearl.match >/dev/null
  if ! wait_line "flint-mobile: signer signature" 15; then
    say "signer: no signature after a matching face; the app's log:"; sed 's/^/  /' "$log" >&2; exit 1
  fi
  kind="$(sed -n 's/^flint-mobile: signer kind //p' "$log" | tr -d '\r' | head -1)"
  [[ "$kind" == simulator ]] || { say "signer: kind '$kind', want the simulator's stand-in" >&2; status=1; }
  "$root/scripts/mobile/verify-signature.sh" "$log" "$out/signer" || status=1
  # The second prompt: a face not recognised signs nothing.
  wait_line "flint-mobile: signer asking: refuse" 10 || { say "signer: the second prompt never came" >&2; exit 1; }
  wait_scan 1 30 || { say "signer: Face ID never scanned for the second prompt (30 s)" >&2; exit 1; }
  # The face not recognised leaves an alert up (Try Face ID Again / Cancel). The system
  # draws it, outside the app's accessibility tree: find-label.py finds Cancel by its
  # label through `axe describe-ui --point`, never at a fixed place. A face sent the
  # moment coreauthd logs the scan can be lost (the HUD keeps scanning, milestone 8):
  # while no alert has come, the face is sent again, at most four times.
  at=""
  for sent in 1 2 3 4; do
    bio -p com.apple.BiometricKit_Sim.pearl.nomatch >/dev/null
    at="$(python3 -I "$root/scripts/mobile/find-label.py" "$udid" Cancel 3 2>/dev/null)" && break
  done
  [[ -n "$at" ]] && say "signer: diag: the alert came after $sent face(s) not recognised; Cancel at $at"
  if [[ -z "$at" ]]; then
    xcrun simctl io "$udid" screenshot "$out/faceid.refused.png" >/dev/null 2>&1
    say "signer: no Cancel on the screen after a face not recognised: $out/faceid.refused.png" >&2
    exit 1
  fi
  xcrun simctl io "$udid" screenshot "$out/faceid.refused.png" >/dev/null 2>&1
  read -r cx cy <<<"$at"
  axe tap -x "$cx" -y "$cy" --udid "$udid" >/dev/null || { say "signer: AXe could not tap Cancel at $cx,$cy" >&2; exit 1; }
  wait_line "flint-mobile: signer check done\|check failed" 15 || true
  if grep -q "still signed\|check failed" "$log"; then
    say "signer: $(grep "still signed\|check failed" "$log" | head -1)" >&2
    status=1
  elif [[ "$(grep -c '^flint-mobile: signer signature' "$log")" != 1 ]]; then
    say "signer: a second signature after Cancel" >&2
    status=1
  elif ! grep -q "^flint-mobile: signer refused: signer_cancelled" "$log"; then
    say "signer: Cancel tapped, but the refusal is not signer_cancelled: $(grep 'signer refused' "$log" | head -1)" >&2
    status=1
  elif ! grep -q "^flint-mobile: signer check done" "$log"; then
    say "signer: the check did not end (the key's delete); the app's log:" >&2; sed 's/^/  /' "$log" >&2
    status=1
  else
    say "signer: a face not recognised, then Cancel: signer_cancelled, nothing signed, key deleted"
  fi
  kill "$console" "$streamer" 2>/dev/null || true
  wait "$console" "$streamer" 2>/dev/null || true
  console=
  xcrun simctl status_bar "$udid" clear
  (( status == 0 )) && say "signer: kind simulator, key made, Face ID allowed → signature verified; cancelled → signer_cancelled, nothing signed"
  exit $status
fi

# 3. Each theme: launch with the console on a file, wait until the page says it has
#    drawn home (the page_ready call), then the screenshot. The app language: the
#    core's and the page's must both be the one the device's stands for (Spanish for
#    Spanish, English for every other one).
status=0
suffix="${lang:+.$lang}${app_lang:+.app-$app_lang}"
# Milestone 108: the app's own language (B8.5), the file the core reads
# (adapters/phonestore/settings_ios.cf), taken away after the run.
settings_file=""
if [[ -n "$app_lang" ]]; then
  data="$(xcrun simctl get_app_container "$udid" "$bundle_id" data)"
  settings_file="$data/Library/Application Support/Flint/settings.json"
  mkdir -p "$(dirname "$settings_file")"
  printf '{"language":"%s"}' "$app_lang" >"$settings_file"
  say "the app's language setting: $app_lang"
fi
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
  xcrun simctl io "$udid" screenshot "$out/home.$theme$suffix.png" >/dev/null 2>&1
  # Milestone 108: `language <lang> (device <tag>, setting <setting>)`.
  core_lang="$(tr -d '\r' <"$log" | sed -n 's/^flint-mobile: language \([a-z]*\) (device \([^,]*\), setting \([a-z]*\))$/\1 \2 \3/p' | head -1)"
  read -r core_lang device_tag core_setting <<<"$core_lang"
  page_lang="$(tr -d '\r' <"$log" | sed -n 's/^flint-mobile: page ready (\([a-z]*\))$/\1/p' | head -1)"
  shopt -s nocasematch
  [[ "$device_tag" == es* ]] && want_lang=es || want_lang=en
  shopt -u nocasematch
  # The app's setting over the device's (B8.5).
  [[ "$app_lang" == en || "$app_lang" == es ]] && want_lang="$app_lang"
  if [[ "${core_setting:-}" != "${app_lang:-system}" ]]; then
    say "$theme: the core read the setting '${core_setting:-}', the run wrote '${app_lang:-none}'" >&2
    status=1
  fi
  if [[ -n "$lang" && "$device_tag" != "$lang" ]]; then
    say "$theme: the device's language is '$device_tag', --lang set '$lang'" >&2
    status=1
  elif [[ "$core_lang" != "$want_lang" || "$page_lang" != "$want_lang" ]]; then
    say "$theme: device '$device_tag' should show '$want_lang'; the core chose '$core_lang', the page '$page_lang'" >&2
    status=1
  fi
  got="$(sed -n 's/^flint-mobile: version //p' "$log" | tr -d '\r' | head -1)"
  if [[ "$got" == "$want" ]]; then
    say "$theme: version $got from the core, language $want_lang (device $device_tag, setting ${core_setting:-}), page ready → $out/home.$theme$suffix.png"
  else
    say "$theme: the app logged version '$got', version.cf says '$want'" >&2
    status=1
  fi
  kill "$console" 2>/dev/null || true
  wait "$console" 2>/dev/null || true
  console=
done
[[ -n "$settings_file" ]] && rm -f "$settings_file"

xcrun simctl status_bar "$udid" clear
if (( keep )); then
  xcrun simctl launch "$udid" "$bundle_id" >/dev/null
  say "left $sim booted, the app running"
fi
exit $status
