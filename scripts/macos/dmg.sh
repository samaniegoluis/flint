#!/usr/bin/env bash
# Builds the macOS disk image from the package's zip (milestone 82):
#
#   scripts/macos/dmg.sh dist/Flint-<version>-macos-arm64.zip
#                        # → dist/Flint-<version>-macos-arm64.dmg, beside the zip
#
# The image holds Flint.app, exactly as the zip has it, and a link to /Applications, so
# a person drags one onto the other. It is compressed (UDZO) and, when
# FLINT_MACOS_SIGN_IDENTITY names a Developer ID (as scripts/package.sh reads it), signed
# with it; ad hoc otherwise is left unsigned, as Gatekeeper opens neither. Notarizing is
# scripts/macos/notarize.sh on the .dmg, after the zip's own: the app inside is then the
# zip's stapled copy, so it opens offline once dragged out.
#
# The self-update never downloads the image: it keeps the zip (scripts/sign-manifest.sh
# names only that), and an app run from the mounted image says to move it to
# Applications first. Reads no secret (Principle 16). Prints the image's path and SHA-256.
set -euo pipefail

zip="${1:-}"
[[ -n "$zip" && -f "$zip" && "$zip" == *-macos-arm64.zip ]] \
  || { echo "usage: scripts/macos/dmg.sh <Flint-…-macos-arm64.zip>" >&2; exit 1; }
[[ "$(uname -s)" == Darwin ]] || { echo "dmg: needs macOS (hdiutil)" >&2; exit 1; }
zip="$(cd "$(dirname "$zip")" && pwd)/$(basename "$zip")"
dmg="${zip%.zip}.dmg"

work="$(mktemp -d "${TMPDIR:-/tmp}/flint-dmg.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir "$work/Flint"
ditto -x -k "$zip" "$work/Flint"
[[ -d "$work/Flint/Flint.app" ]] || { echo "dmg: $zip does not hold Flint.app" >&2; exit 1; }
ln -s /Applications "$work/Flint/Applications"

rm -f "$dmg"
hdiutil create -quiet -volname Flint -srcfolder "$work/Flint" -fs HFS+ -format UDZO -ov "$dmg"
if [[ -n "${FLINT_MACOS_SIGN_IDENTITY:-}" ]]; then
  kc=()
  [[ -z "${FLINT_MACOS_KEYCHAIN:-}" ]] || kc=(--keychain "$FLINT_MACOS_KEYCHAIN")
  codesign --force --timestamp ${kc[@]+"${kc[@]}"} --sign "$FLINT_MACOS_SIGN_IDENTITY" "$dmg"
  codesign --verify --strict "$dmg"
else
  echo "dmg: not signed (FLINT_MACOS_SIGN_IDENTITY is not set)"
fi
hdiutil verify -quiet "$dmg"
sum=$(shasum -a 256 "$dmg" | awk '{print $1}')
echo "dmg: $dmg"
echo "dmg: sha256 $sum"
