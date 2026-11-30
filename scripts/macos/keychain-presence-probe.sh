#!/usr/bin/env bash
# The Touch ID probe (milestone 81, D-171): can a Flint.app signed with a Developer ID and
# carrying packaging/macos/flint.provisionprofile keep a vault key behind presence in the
# data-protection keychain, and does nothing else reach it?
#
#   FLINT_MACOS_SIGN_IDENTITY="Developer ID Application: Your Name (TEAMID)" \
#     scripts/macos/keychain-presence-probe.sh
#
# Builds tools/keychain-probe/presence_probe.mm over the keychain shim as Objective-C++
# (as the app is), lays it out as a Probe.app with Flint's bundle id, the profile and the
# entitlements scripts/macos/sign.sh gives Flint, and runs it with interaction off: no
# dialog is ever shown; an item behind presence answers "only the person opens it".
# The real Touch ID dialog is the owner's check. Its items use the service
# "FlintPresenceProbe" and are removed at the end. Reads no secret. Needs a Mac whose
# Touch ID is usable (not a closed lid).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
[[ "$(uname -s)" == Darwin ]] || { echo "keychain-presence-probe: macOS only" >&2; exit 1; }
identity="${FLINT_MACOS_SIGN_IDENTITY:-}"
[[ -n "$identity" ]] || { echo "keychain-presence-probe: FLINT_MACOS_SIGN_IDENTITY is not set" >&2; exit 1; }
profile="$root/packaging/macos/flint.provisionprofile"
[[ -f "$profile" ]] || { echo "keychain-presence-probe: $profile is missing" >&2; exit 1; }

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-presence-probe.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
clang++ -std=c++23 -fobjc-arc -O1 -I "$root/src/adapters/keychain/native" \
  "$root/tools/keychain-probe/presence_probe.mm" \
  -framework Security -framework CoreFoundation -framework Foundation -framework LocalAuthentication \
  -o "$tmp/probe"

bundle() {
  local dir="$1"
  mkdir -p "$dir/Contents/MacOS"
  cat > "$dir/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>engineer.samaniego.flint.desktop</string>
<key>CFBundleExecutable</key><string>Flint</string>
<key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
PLIST
  cp "$tmp/probe" "$dir/Contents/MacOS/Flint"
}

# The entitlements sign.sh gives a Developer ID Flint with its profile.
ent="$tmp/flint.entitlements"
"$root/scripts/macos/sign.sh" --print-entitlements "$profile" > "$ent"

app="$tmp/signed/Probe.app"
bundle "$app"
cp "$profile" "$app/Contents/embedded.provisionprofile"
codesign --force --timestamp=none --options runtime --entitlements "$ent" -s "$identity" "$app" >/dev/null
noprof="$tmp/noprofile/Probe.app"
bundle "$noprof"
codesign --force --timestamp=none --options runtime -s "$identity" "$noprof" >/dev/null
adhoc="$tmp/adhoc/Probe.app"
bundle "$adhoc"
codesign --force -s - "$adhoc" >/dev/null

APP="$app/Contents/MacOS/Flint"
pass=0
fail=0
expect() {
  local what="$1" want="$2"; shift 2
  local got
  got="$("$@" 2>&1 || true)"
  if [[ "$got" =~ $want ]]; then
    pass=$((pass + 1)); echo "ok    $what ($got)"
  else
    fail=$((fail + 1)); echo "FAIL  $what: want '$want', got '$got'"
  fi
}
acct="vault-probe-$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')"
cleanup_items() { "$APP" forget "$acct" >/dev/null 2>&1 || true; }
trap 'cleanup_items; rm -rf "$tmp"' EXIT

expect "the signed app with its profile can keep a key behind presence" "ready=yes" "$APP" ready
expect "a Developer ID copy without the profile cannot" "ready=no status=-34018" "$noprof/Contents/MacOS/Flint" ready
expect "an ad-hoc copy cannot" "ready=no status=-34018" "$adhoc/Contents/MacOS/Flint" ready

expect "a remembered key starts in the file-based keychain" "save rc=0" "$APP" save-file "$acct" k3y-probe
expect "it is there, not behind presence" "behind=1 file=0" "$APP" where "$acct"
expect "turning Touch ID on moves it, asking nothing" "move rc=0" "$APP" move-on "$acct"
expect "then it is behind presence only" "behind=0 file=1" "$APP" where "$acct"
expect "reading it without the person is refused" "read rc=4 .*bytes=0" "$APP" read-silent "$acct"
expect "a copy without the profile does not see it" "behind=1 file=1" "$noprof/Contents/MacOS/Flint" where "$acct"
expect "an ad-hoc copy does not see it" "behind=1 file=1" "$adhoc/Contents/MacOS/Flint" where "$acct"
expect "forgetting removes it" "forget behind=0" "$APP" forget "$acct"
expect "then it is gone from both" "behind=1 file=1" "$APP" where "$acct"

echo "keychain-presence-probe: $pass passed, $fail failed"
[[ $fail -eq 0 ]]
