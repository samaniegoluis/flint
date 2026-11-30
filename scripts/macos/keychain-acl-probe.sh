#!/usr/bin/env bash
# The keychain access-list probe (milestone 80, D-099): does an item Flint's shim creates
# for both binaries open, with no dialog, to the app and the CLI signed by one team, also
# after both are rebuilt and re-signed (an update), and to nothing else?
#
#   FLINT_MACOS_SIGN_IDENTITY="Developer ID Application: Your Name (TEAMID)" \
#     scripts/macos/keychain-acl-probe.sh
#
# Builds tools/keychain-probe/probe.cpp over src/adapters/keychain/native/flint_keychain.hpp,
# lays it out as a Probe.app with the CLI in Contents/Helpers (Flint's layout), signs both
# as scripts/macos/sign.sh does, and runs it against a temporary keychain with user
# interaction off: a read the keychain would ask about fails (-25293 or -25308) instead of
# showing a dialog. The login keychain is never touched; the temporary one is deleted at the end.
# Needs the identity's certificate in the keychain search list; reads no secret.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
[[ "$(uname -s)" == Darwin ]] || { echo "keychain-acl-probe: macOS only" >&2; exit 1; }
identity="${FLINT_MACOS_SIGN_IDENTITY:-}"
[[ -n "$identity" ]] || { echo "keychain-acl-probe: FLINT_MACOS_SIGN_IDENTITY is not set" >&2; exit 1; }

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-kc-probe.XXXXXX")"
kcpath="$tmp/probe.keychain-db"
cleanup() { security delete-keychain "$kcpath" >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap cleanup EXIT
kcpw="$(head -c 18 /dev/urandom | od -An -tx1 | tr -d ' \n')"
security create-keychain -p "$kcpw" "$kcpath"
security set-keychain-settings "$kcpath"
security unlock-keychain -p "$kcpw" "$kcpath"
export FLINT_KC_PROBE_KEYCHAIN="$kcpath"

app="$tmp/signed/Probe.app"
build() {
  clang++ -std=c++23 -O1 -DPROBE_BUILD="$1" -I "$root/src/adapters/keychain/native" \
    "$root/tools/keychain-probe/probe.cpp" -framework Security -framework CoreFoundation -o "$2"
}
bundle() {
  local dir="$1" exe="$2"
  mkdir -p "$dir/Contents/MacOS" "$dir/Contents/Helpers"
  cat > "$dir/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>engineer.samaniego.flint.kcprobe</string>
<key>CFBundleExecutable</key><string>Flint</string>
<key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
PLIST
  cp "$exe" "$dir/Contents/MacOS/Flint"
  cp "$exe" "$dir/Contents/Helpers/flint"
}
sign_signed() {
  codesign --force --timestamp=none --options runtime -s "$identity" \
    --identifier engineer.samaniego.flint.kcprobe.cli "$app/Contents/Helpers/flint" >/dev/null 2>&1
  codesign --force --timestamp=none --options runtime -s "$identity" "$app" >/dev/null 2>&1
}

build 1 "$tmp/probe1"
build 2 "$tmp/probe2"
bundle "$app" "$tmp/probe1"
sign_signed
adhoc="$tmp/adhoc/Probe.app"
bundle "$adhoc" "$tmp/probe1"
codesign --force -s - "$adhoc/Contents/Helpers/flint" >/dev/null 2>&1
codesign --force -s - "$adhoc" >/dev/null 2>&1
mkdir -p "$tmp/other"
cp "$tmp/probe1" "$tmp/other/flint"
codesign --force --options runtime -s "$identity" --identifier engineer.samaniego.other "$tmp/other/flint" >/dev/null 2>&1

APP="$app/Contents/MacOS/Flint"
CLI="$app/Contents/Helpers/flint"
asked='status=-25(293|308)'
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
note() { local what="$1"; shift; echo "note  $what: $("$@" 2>&1 || true)"; }

expect "the signed app sees the CLI as its peer" "shared_list=yes" "$APP" whoami
expect "the signed CLI sees the app as its peer" "shared_list=yes" "$CLI" whoami
expect "an ad-hoc bundle gets no shared list" "shared_list=no" "$adhoc/Contents/MacOS/Flint" whoami
expect "a signed binary outside a bundle gets no shared list" "shared_list=no" "$tmp/other/flint" whoami

expect "the app saves a shared token" "save rc=0" "$APP" save tok-a s3cret-a 1
expect "the CLI reads it with no dialog" "load match" "$CLI" load tok-a s3cret-a
expect "another program signed by the same team is asked" "$asked" "$tmp/other/flint" load tok-a s3cret-a
expect "an ad-hoc copy is asked" "$asked" "$adhoc/Contents/Helpers/flint" load tok-a s3cret-a
expect "the CLI saves a shared token" "save rc=0" "$CLI" save tok-c s3cret-c 1
expect "the app reads it with no dialog" "load match" "$APP" load tok-c s3cret-c
expect "the CLI overwrites the app's token" "save rc=0" "$CLI" save tok-a s3cret-a2 1
expect "the app reads the new value" "load match" "$APP" load tok-a s3cret-a2

expect "the app saves an item of its own (a vault key)" "save rc=0" "$APP" save key-a k3y-a 0
expect "the app reads its own item" "load match" "$APP" load key-a k3y-a
expect "the CLI is asked for the app's own item (Principle 11)" "$asked" "$CLI" load key-a k3y-a

# An update: both rebuilt (a new cdhash) and re-signed by the same team.
bundle "$app" "$tmp/probe2"
sign_signed
expect "after the update, the app is build 2" "build=2" "$APP" whoami
expect "after the update, the CLI reads the app's token" "load match" "$CLI" load tok-a s3cret-a2
expect "after the update, the app reads the CLI's token" "load match" "$APP" load tok-c s3cret-c
expect "after the update, the app reads its own item" "load match" "$APP" load key-a k3y-a
expect "after the update, the CLI is still asked for the app's own item" "$asked" "$CLI" load key-a k3y-a

# An item made before milestone 80: the keychain's default list, its creator only.
expect "the app saves an old-style token" "save rc=0" "$APP" save old-a 0ld-a 0
expect "the CLI is asked for it" "$asked" "$CLI" load old-a 0ld-a 1
expect "the app reads it as a shared item, which gives it the list" "load match" "$APP" load old-a 0ld-a 1
expect "the CLI then reads it with no dialog" "load match" "$CLI" load old-a 0ld-a 1
expect "another program is still asked" "$asked" "$tmp/other/flint" load old-a 0ld-a 1
expect "the app saves a vault key (not shared)" "save rc=0" "$APP" save key-b k3y-b 0
expect "reading it unshared leaves it the app's own" "load match" "$APP" load key-b k3y-b 0
expect "the CLI is asked for it" "$asked" "$CLI" load key-b k3y-b 0
expect "a program that is not the creator cannot delete it" "status=-25244" "$CLI" forget key-b
expect "the app forgets its own item" "forget rc=0" "$APP" forget key-b
expect "then it is absent" "load absent" "$APP" load key-b k3y-b 0

[[ -z "${FLINT_KC_PROBE_DUMP:-}" ]] || security dump-keychain -a "$kcpath" | sed -n '/0x00000007/,+3p;/applications/,+6p'
echo "keychain-acl-probe: $pass passed, $fail failed"
[[ $fail -eq 0 ]]
