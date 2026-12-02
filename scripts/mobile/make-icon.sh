#!/usr/bin/env bash
# Renders the iOS app icon (src/drivers/mobile/icon/flint-ios-icon.svg) into the PNG the
# app's build.cf names (Icon), committed so a build needs no SVG tool (mobile milestone
# 18, DM-053). cfire build makes the iOS sizes from it, compiles Assets.car with actool
# and names AppIcon in Info.plist.
#
# The PNG is opaque, with no alpha channel: App Store Connect refuses a 1024 px icon
# that has one. rsvg-convert always writes RGBA, so the PNG goes through BMP in sips,
# which holds RGB only, and back.
#
#   scripts/mobile/make-icon.sh        # needs rsvg-convert (librsvg) and macOS sips
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
dir="$root/src/drivers/mobile/icon"
svg="$dir/flint-ios-icon.svg"
png="$dir/flint-ios-icon-1024.png"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-ios-icon.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT

rsvg-convert -w 1024 -h 1024 "$svg" -o "$tmp/rgba.png"
sips -s format bmp "$tmp/rgba.png" --out "$tmp/rgb.bmp" >/dev/null
sips -s format png "$tmp/rgb.bmp" --out "$png" >/dev/null
[[ "$(sips -g hasAlpha "$png" | awk '/hasAlpha/ {print $2}')" == "no" ]] \
  || { echo "make-icon: $png still has an alpha channel" >&2; exit 1; }
echo "make-icon: $png"
