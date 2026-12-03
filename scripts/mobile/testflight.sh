#!/usr/bin/env bash
# The app on TestFlight (milestone 98): build the release app for the iPhone, sign it for
# the App Store, check it with Apple and upload it. App Store Connect then processes it and
# hands it to the internal testers.
#
#   sec with APPLE_DISTRIBUTION_P12_BASE64 APPLE_DISTRIBUTION_P12_PASSWORD \
#            APPLE_APPSTORE_PROFILE_BASE64 \
#            APPLE_NOTARY_KEY_ID APPLE_NOTARY_ISSUER_ID APPLE_NOTARY_KEY_P8 -- \
#     scripts/mobile/testflight.sh             # build, sign, validate, upload
#   … scripts/mobile/testflight.sh --dry-run   # the same names: build, sign, validate, no
#                                              # upload; without the three APPLE_NOTARY_*,
#                                              # no check with Apple either
#
# The .ipa is build/mobile/testflight/Flint-<version>-<build>.ipa.
#
# Signing details never enter the repo (DM-004, Principle 26). Everything comes from the
# environment only (Infisical /flint on the owner's Mac, D-187), as the Developer ID does
# for the desktop:
#
#   APPLE_DISTRIBUTION_P12_BASE64, APPLE_DISTRIBUTION_P12_PASSWORD
#       the Apple Distribution certificate and its key, a .p12 in base64: imported into a
#       temporary keychain (scripts/macos/keychain.sh create distribution), removed on exit
#   APPLE_APPSTORE_PROFILE_BASE64
#       the App Store profile for engineer.samaniego.flint.mobile, base64
#   APPLE_NOTARY_KEY_ID, APPLE_NOTARY_ISSUER_ID, APPLE_NOTARY_KEY_P8
#       an App Store Connect API key with the Developer role or above (the notarization
#       key serves); its .p8 goes to a private temporary file for altool
#
# Nothing of them is printed.
#
# CFIRE-UPSTREAM: CFI-010
# cfire writes the Info.plist with a fixed version and build number (build.cf takes
# literals only, and no flag sets them), with no DTCompiler and no
# UIRequiredDeviceCapabilities (build.cf's InfoPlist takes strings and booleans, not an
# array). They are set here after the build, and the app is signed again.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/testflight"
release_id="engineer.samaniego.flint.mobile"
dry=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) dry=1; shift ;;
    *) echo "testflight: unknown argument $1" >&2; exit 2 ;;
  esac
done

fail() { echo "testflight: $*" >&2; exit 1; }

# A build Apple keeps is a commit anyone can find again: no uncommitted changes, except
# for a dry run.
if [[ $dry -eq 0 && -n "$(git -C "$root" status --porcelain)" ]]; then
  fail "the tree has uncommitted changes: commit them first (or --dry-run)"
fi

for v in APPLE_DISTRIBUTION_P12_BASE64 APPLE_DISTRIBUTION_P12_PASSWORD APPLE_APPSTORE_PROFILE_BASE64; do
  [[ -n "${!v:-}" ]] || fail "$v is not set: run this under sec with (see the top of this script)"
done

have_key=1
for v in APPLE_NOTARY_KEY_ID APPLE_NOTARY_ISSUER_ID APPLE_NOTARY_KEY_P8; do
  [[ -n "${!v:-}" ]] || have_key=0
done
[[ $dry -eq 1 || $have_key -eq 1 ]] || fail "the App Store Connect key is not set: run this under sec with APPLE_NOTARY_KEY_ID APPLE_NOTARY_ISSUER_ID APPLE_NOTARY_KEY_P8 --"

work="$(mktemp -d "${TMPDIR:-/tmp}/flint-testflight.XXXXXX")"
chmod 700 "$work"
keychain=""
cleanup() {
  [[ -z "$keychain" ]] || "$root/scripts/macos/keychain.sh" delete "$keychain" 2>/dev/null || true
  rm -rf "$work"
}
trap cleanup EXIT

profile="$work/appstore.mobileprovision"
(umask 077; printf '%s' "$APPLE_APPSTORE_PROFILE_BASE64" | base64 -D > "$profile") \
  || fail "APPLE_APPSTORE_PROFILE_BASE64 is not base64"
keychain="$("$root/scripts/macos/keychain.sh" create distribution 2>/dev/null | sed -n 's/^FLINT_MACOS_KEYCHAIN=//p')"
[[ -n "$keychain" ]] || fail "the Apple Distribution .p12 did not import (APPLE_DISTRIBUTION_P12_*)"
# The identity by its hash, in the temporary keychain: never a copy in the login keychain.
identity="$(security find-identity -v -p codesigning "$keychain" | sed -n 's/^ *[0-9]*) \([0-9A-F]\{40\}\) "Apple Distribution.*/\1/p' | head -1)"
[[ -n "$identity" ]] || fail "no Apple Distribution identity in the temporary keychain"

# The profile must be an App Store one for the release id: a development profile would
# upload nothing TestFlight can install.
security cms -D -i "$profile" > "$work/profile.plist" 2>/dev/null \
  || fail "APPLE_APPSTORE_PROFILE_BASE64 is not a provisioning profile"
plutil -extract Entitlements xml1 -o "$work/entitlements.plist" "$work/profile.plist"
app_id="$(plutil -extract application-identifier raw "$work/entitlements.plist")"
[[ "$app_id" == *".$release_id" ]] || fail "the profile is not for $release_id"
[[ "$(plutil -extract get-task-allow raw "$work/entitlements.plist")" == false ]] \
  || fail "the profile is a development one (get-task-allow): it must be an App Store profile"
[[ "$(plutil -extract beta-reports-active raw "$work/entitlements.plist" 2>/dev/null)" == true ]] \
  || fail "the profile does not allow TestFlight (beta-reports-active): it must be an App Store profile"
plutil -extract ProvisionedDevices raw "$work/profile.plist" >/dev/null 2>&1 \
  && fail "the profile names devices (an ad hoc one): it must be an App Store profile"
# CFIRE-UPSTREAM: CFI-011
# The profile grants the team's wildcard keychain group (<team>.*), which cfire signs in
# as it is: the app then reads every keychain group of the team, the development app's
# pairings included. Xcode signs an app with its own group only; so does this.
plutil -replace keychain-access-groups -json "[\"$app_id\"]" "$work/entitlements.plist"

# The version people see is the last release's (X.Y.Z, all Apple takes); the build
# number grows with every commit on main, so each upload's is new.
"$root/scripts/version.sh" --write >/dev/null
full="$("$root/scripts/version.sh")"
short="$(printf '%s' "$full" | sed -E 's/^([0-9]+\.[0-9]+\.[0-9]+).*/\1/')"
[[ "$short" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "no release version in '$full'"
build="$("$root/scripts/version.sh" --build-number)"
echo "testflight: Flint $short ($build), from $full"

"$root/scripts/mobile/deps-ios.sh" | grep -v '(built)$' || true
app="$root/build/mobile/FlintMobile.app"
rm -rf "$app"
# cxx.sh: cfire's quoted iOS sysroot (CFI-002) and libsodium's flags from pkgconfig/ios
# (CFI-004), as device.sh. No --bundle-id: build.cf's is the release id (DM-029).
(cd "$root/src/drivers/mobile" && CFIRE_CXX="$root/scripts/mobile/cxx.sh" \
  FLINT_MOBILE_PKGS=libsodium PKG_CONFIG_PATH="" PKG_CONFIG_LIBDIR="$root/src/adapters/pkgconfig/ios" \
  cfire build --target ios --sign "$identity" --provisioning-profile "$profile") \
  > "$work/build.log" 2>&1 || { grep -v -e PREFER-ENUM -e 'warning:' "$work/build.log" >&2; fail "cfire build failed"; }
[[ -d "$app" ]] || fail "cfire build made no $app"

plist="$app/Info.plist"
[[ "$(plutil -extract CFBundleIdentifier raw "$plist")" == "$release_id" ]] || fail "the app's bundle id is not $release_id"
plutil -replace CFBundleShortVersionString -string "$short" "$plist"
plutil -replace CFBundleVersion -string "$build" "$plist"
plutil -replace DTCompiler -string com.apple.compilers.llvm.clang.1_0 "$plist"
plutil -replace UIRequiredDeviceCapabilities -json '["arm64"]' "$plist"
for k in DTPlatformName DTPlatformVersion DTPlatformBuild DTSDKName DTSDKBuild DTXcode DTXcodeBuild \
         MinimumOSVersion UIDeviceFamily ITSAppUsesNonExemptEncryption CFBundleIconName; do
  plutil -extract "$k" raw "$plist" >/dev/null 2>&1 \
    || plutil -extract "CFBundleIcons.CFBundlePrimaryIcon.$k" raw "$plist" >/dev/null 2>&1 \
    || fail "Info.plist has no $k"
done
xcrun assetutil --info "$app/Assets.car" 2>/dev/null | grep -q '"PixelWidth" : 1024' \
  || fail "Assets.car holds no 1024-pixel icon"
[[ -f "$app/PrivacyInfo.xcprivacy" ]] || fail "the app has no privacy manifest"

# Signed again over the edited Info.plist, with the profile's entitlements, as Xcode's
# export does: the executable is the bundle's only code.
codesign --force --keychain "$keychain" --sign "$identity" --entitlements "$work/entitlements.plist" \
  --generate-entitlement-der "$app" 2>"$work/sign.log" || { cat "$work/sign.log" >&2; fail "codesign failed"; }
codesign --verify --strict --deep "$app" 2>"$work/sign.log" || { cat "$work/sign.log" >&2; fail "the signature does not verify"; }
codesign -d --entitlements - --xml "$app" 2>/dev/null > "$work/signed.plist"
grep -q beta-reports-active "$work/signed.plist" || fail "the signed app does not carry the profile's entitlements"
grep -q '\.\*<' "$work/signed.plist" && fail "the signed app still has a wildcard keychain group"

mkdir -p "$out"
ipa="$out/Flint-$short-$build.ipa"
rm -rf "$work/Payload" "$ipa"
mkdir "$work/Payload"
ditto "$app" "$work/Payload/$(basename "$app")"
(cd "$work" && ditto -c -k --sequesterRsrc --keepParent Payload "$ipa")
echo "testflight: $ipa"

[[ $have_key -eq 1 ]] || { echo "testflight: dry run, no key: not validated with Apple"; exit 0; }
key="$work/AuthKey_$APPLE_NOTARY_KEY_ID.p8"
(umask 077; printf '%s\n' "$APPLE_NOTARY_KEY_P8" > "$key")
auth=(--apiKey "$APPLE_NOTARY_KEY_ID" --apiIssuer "$APPLE_NOTARY_ISSUER_ID" --p8-file-path "$key")

echo "testflight: validating with App Store Connect"
xcrun altool --validate-app -f "$ipa" -t ios "${auth[@]}" > "$work/validate.log" 2>&1 \
  || { cat "$work/validate.log" >&2; fail "App Store Connect refused the app"; }
grep -E "No errors|VALIDATION SUCCEEDED" "$work/validate.log" || tail -3 "$work/validate.log"
[[ $dry -eq 0 ]] || { echo "testflight: dry run: validated, not uploaded"; exit 0; }

echo "testflight: uploading (App Store Connect then processes it, usually 5-30 minutes)"
xcrun altool --upload-app -f "$ipa" -t ios "${auth[@]}" > "$work/upload.log" 2>&1 \
  || { cat "$work/upload.log" >&2; fail "the upload failed"; }
grep -E "No errors|UPLOAD SUCCEEDED|Delivery UUID" "$work/upload.log" || tail -3 "$work/upload.log"
echo "testflight: uploaded Flint $short ($build); TestFlight shows it once processed"
