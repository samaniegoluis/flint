#!/usr/bin/env bash
# The app on the owner's iPhone (milestones 6 and 7): build for `ios`, sign, install and launch
# with `cfire run --ios-device` (xcrun devicectl), the app's console on this terminal
# and in build/mobile/device/app.log. Needs the iPhone plugged in (or paired over
# Wi-Fi), in developer mode, and trusted.
#
#   scripts/mobile/device.sh                  # the app as it is
#   scripts/mobile/device.sh --check signer   # the signing key in the Secure Enclave:
#       approve the first Face ID prompt, Cancel the second; the signature is then
#       verified with openssl here (verify-signature.sh)
#   scripts/mobile/device.sh --check crypto   # milestone 7: libsodium built for iphoneos,
#       run once: no prompt; its values are checked here with the Mac's libsodium
#       (envelope.py), as sim.sh --check crypto does
#   scripts/mobile/device.sh --check flow     # milestone 9: the approval flow on the core,
#       by hand: open the MacBook Pro's request, pick 1 h, Allow, Face ID; once it says
#       allowed, Ctrl-C: the desktop's side is checked here (verify-flow.py)
#
# Signing details never enter the repo (DM-004, Principle 4): they are read from
# ~/.config/flint-mobile/signing.env ($FLINT_SIGNING_ENV to read another), a file of
# shell assignments:
#
#   FLINT_SIGN_IDENTITY="Apple Development: …"        # `security find-identity -p codesigning -v`
#   FLINT_PROVISIONING_PROFILE="/path/to/….mobileprovision"   # its entitlements are used
#   FLINT_BUNDLE_ID="…"      # optional: the id the profile is for, if not engineer.samaniego.flint.mobile.dev
#                            # (a development build; never the release id in build.cf, DM-029)
#   FLINT_DEVICE="…"         # optional: the iPhone's name or UDID (`xcrun devicectl list devices`)
#
# Nothing from that file is printed by this script.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/device"
env_file="${FLINT_SIGNING_ENV:-$HOME/.config/flint-mobile/signing.env}"
check=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --check) check="${2:-}"; shift 2 ;;
    *) echo "device: unknown argument $1" >&2; exit 2 ;;
  esac
done
[[ -z "$check" || "$check" == signer || "$check" == crypto || "$check" == flow ]] || { echo "device: unknown check '$check'" >&2; exit 2; }

fail() { echo "device: $*" >&2; exit 1; }
[[ -f "$env_file" ]] || fail "no $env_file: write it first (see the top of this script); signing details stay outside the repo (DM-004)"
FLINT_SIGN_IDENTITY="" FLINT_PROVISIONING_PROFILE="" FLINT_BUNDLE_ID="" FLINT_DEVICE=""
# shellcheck source=/dev/null
source "$env_file"
[[ -n "$FLINT_SIGN_IDENTITY" ]] || fail "FLINT_SIGN_IDENTITY is not set in $env_file"
[[ -f "$FLINT_PROVISIONING_PROFILE" ]] || fail "FLINT_PROVISIONING_PROFILE in $env_file is not a file"

# The iPhone must be reachable before anything is built. cfire's --ios-device takes a
# device only with its tunnel up (devicectl's tunnelState "connected"); over Wi-Fi a
# paired iPhone stays "disconnected" until something asks it for anything, so ask it
# for its details first, which opens the tunnel, then read the state.
devices() {  # the paired physical devices: udid, tunnel state, name; one per line
  local j="$out/devices.json"
  xcrun devicectl list devices --json-output "$j" >/dev/null 2>&1 || return 0
  python3 -I -c '
import json, sys
for d in json.load(open(sys.argv[1]))["result"]["devices"]:
    if d.get("hardwareProperties", {}).get("reality") == "physical":
        c = d.get("connectionProperties", {})
        print(d["hardwareProperties"].get("udid", ""), c.get("tunnelState", ""), d["deviceProperties"].get("name", ""), sep="\t")' "$j"
}
mkdir -p "$out"
phone="$(devices | { if [[ -n "$FLINT_DEVICE" ]]; then grep -F -- "$FLINT_DEVICE"; else cat; fi; } | head -1 || true)"
[[ -n "$phone" ]] || fail "no paired iPhone (xcrun devicectl list devices): pair it with this Mac first"
udid="${phone%%$'\t'*}"
xcrun devicectl device info details --device "$udid" >/dev/null 2>&1 || true
devices | grep -F -- "$udid" | grep -q $'\tconnected\t' \
  || fail "the iPhone is paired but not reachable: unlock it and keep it on the same Wi-Fi as this Mac, or connect it by USB, then run this again"

# Over Wi-Fi the tunnel closes after some 10 s with nothing asked, and the build is longer
# than that: keep asking until this script ends, or cfire finds no iPhone to install on.
(while kill -0 $$ 2>/dev/null; do
  xcrun devicectl device info details --device "$udid" >/dev/null 2>&1 || true
  sleep 4
done) &
keep=$!
trap 'kill "$keep" 2>/dev/null || true' EXIT

"$root/scripts/version.sh" --write >/dev/null
"$root/scripts/mobile/deps-ios.sh" | grep -v '(built)$' || true
rm -rf "$root/build/mobile/FlintMobile.app"

# CFIRE-UPSTREAM: CFI-011
# The profile's entitlements with the keychain narrowed to this app's own group: as the
# profile has it (<team>.*), cfire would sign in the whole team's keychain, and this
# build would read the TestFlight app's pairings. Written under build/ (gitignored): it
# names the team.
ent="$out/entitlements.plist"
security cms -D -i "$FLINT_PROVISIONING_PROFILE" 2>/dev/null | plutil -extract Entitlements xml1 -o "$ent" - \
  || fail "FLINT_PROVISIONING_PROFILE is not a provisioning profile"
app_id="$(plutil -extract application-identifier raw "$ent")"
plutil -replace keychain-access-groups -json "[\"$app_id\"]" "$ent"

run=(cfire run --ios-device --sign "$FLINT_SIGN_IDENTITY" --provisioning-profile "$FLINT_PROVISIONING_PROFILE" --entitlements "$ent")
run+=(--bundle-id "${FLINT_BUNDLE_ID:-engineer.samaniego.flint.mobile.dev}")
[[ -n "$FLINT_DEVICE" ]] && run+=(--device "$FLINT_DEVICE")
[[ -n "$check" ]] && run+=(-- "--check=$check")

log="$out/app.log"
echo "device: building, signing and launching on the iPhone (Ctrl-C ends it)"
[[ "$check" == signer ]] && echo "device: on the phone, approve the first prompt, then Cancel the second"
[[ "$check" == crypto ]] && echo "device: nothing to answer on the phone; Ctrl-C once 'crypto check done' shows"
[[ "$check" == flow ]] && echo "device: on the phone, MacBook Pro's request → 1 h → Allow → Face ID; Ctrl-C once 'flow ran' shows"
# cxx.sh: cfire's quoted iOS sysroot (CFI-002) and libsodium's flags from pkgconfig/ios,
# the iPhone's archive (CFI-004). No FLINT_MOBILE_ENTITLEMENTS: a device build's
# entitlements come from the provisioning profile, narrowed above (CFI-011).
status=0
# Ctrl-C ends the app's console, not this script: the checks below still run. A trap
# with a body (not '') leaves the children's SIGINT as it is.
trap 'echo' INT
(cd "$root/src/drivers/mobile" && CFIRE_CXX="$root/scripts/mobile/cxx.sh" \
  FLINT_MOBILE_PKGS=libsodium PKG_CONFIG_PATH="" PKG_CONFIG_LIBDIR="$root/src/adapters/pkgconfig/ios" \
  "${run[@]}") 2>&1 \
  | tee "$log" | grep --line-buffered -v "PREFER-ENUM" || status=$?
trap - INT
# The phone went away between the check above and the launch: say so, not a check's
# verdict over an empty log.
grep -qE "no connected (physical )?iOS device" "$log" \
  && fail "the iPhone was not reachable at launch: unlock it, same Wi-Fi or USB, and run this again"
# Ended by Ctrl-C after a check: its own verdict below decides.
[[ -n "$check" ]] && status=0

if [[ "$check" == signer ]]; then
  kind="$(sed -n 's/^flint-mobile: signer kind //p' "$log" | tr -d '\r' | head -1)"
  [[ "$kind" == secure-enclave ]] || fail "signer kind '$kind', want secure-enclave"
  "$root/scripts/mobile/verify-signature.sh" "$log" "$out/signer"
  grep -q "^flint-mobile: signer refused: signer_cancelled" "$log" \
    || fail "the cancelled prompt was not refused: $(grep '^flint-mobile: signer' "$log" | tail -2 | tr '\n' ' ')"
  grep -q "^flint-mobile: signer check done" "$log" || fail "the check did not finish (delete)"
  echo "device: Secure Enclave key, Face ID allowed → signature verified, cancelled → refused, key deleted"
fi
if [[ "$check" == crypto ]]; then
  python3 -I "$root/scripts/mobile/envelope.py" verify "$log" || exit 1
  echo "device: libsodium $(sed -n 's/^flint-mobile: crypto libsodium //p' "$log" | tr -d '\r' | head -1) on the iPhone agrees with the Mac"
fi
if [[ "$check" == flow ]]; then
  kind="$(sed -n 's/^flint-mobile: flow keys made [-0-9]*, kind //p' "$log" | tr -d '\r' | head -1)"
  [[ "$kind" == secure-enclave ]] || fail "signer kind '$kind', want secure-enclave"
  grep -q "^flint-mobile: flow ran 9f2c4e81a7d03b56" "$log" || fail "the Mac's request did not run: $(grep '^flint-mobile: flow' "$log" | tail -3 | tr '\n' ' ')"
  python3 -I "$root/scripts/mobile/verify-flow.py" flow "$log" "$out" || exit 1
  echo "device: allowed on the iPhone, signed in the Secure Enclave, the desktop's bytes are §5.3's, openssl verifies"
fi
exit $status
