#!/usr/bin/env bash
# libsodium for the app (milestone 7): a static archive for the iOS simulator and one for
# the iPhone, both arm64, at the app's IosMin, from the source pinned in
# scripts/deps-macos.sh (version, URL and SHA-256 read from its PINS, never repeated here).
#
#   scripts/mobile/deps-ios.sh     # → build/deps/ios-sim-arm64/, build/deps/ios-arm64/
#                                  #   (lib/libsodium.a, include/, lib/pkgconfig/libsodium.pc)
#
# sim.sh and device.sh run it first; a prefix already built at the pinned version is
# kept. The app reaches it through src/adapters/pkgconfig/ios-sim/ or ios/ (CF-031 pattern),
# which those scripts put on PKG_CONFIG_PATH together with the prefix's own pkgconfig.
# FLINT_DEPS_JOBS sets make's parallelism.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
[[ "$(uname -s)" == Darwin ]] || { echo "deps-ios: run it on macOS" >&2; exit 1; }

IOS_MIN=17.0     # src/drivers/mobile/build.cf's IosMin
src="$root/build/deps/src"
jobs="${FLINT_DEPS_JOBS:-$(sysctl -n hw.ncpu)}"
mkdir -p "$src"

# The one pin, from deps-macos.sh: "libsodium <version> <url> <sha256>".
pin="$(sed -n 's/^ *"\(libsodium [^"]*\)"$/\1/p' "$root/scripts/deps-macos.sh")"
read -r name ver url sum <<<"$pin"
[[ "$name" == libsodium && -n "$ver" && "$url" == https://* && ${#sum} == 64 ]] \
  || { echo "deps-ios: no libsodium pin in scripts/deps-macos.sh" >&2; exit 1; }

file="$src/$(basename "$url")"
if [[ ! -f "$file" ]] || ! echo "$sum  $file" | shasum -a 256 -c - >/dev/null 2>&1; then
  echo "deps-ios: downloading $name $ver"
  curl -fsSL --retry 3 -o "$file.part" "$url"
  echo "$sum  $file.part" | shasum -a 256 -c - >/dev/null \
    || { echo "deps-ios: $name $ver: SHA-256 mismatch" >&2; rm -f "$file.part"; exit 1; }
  mv "$file.part" "$file"
fi

# <prefix name> <sdk> <min-version flag>
build() {
  local prefix="$root/build/deps/$1" sdk=$2 minflag=$3
  local stamp="$prefix/.built-$name-$ver"
  if [[ -f "$stamp" ]]; then
    echo "deps-ios: $name $ver for $sdk (built)"
    return
  fi
  echo "deps-ios: $name $ver for $sdk"
  rm -rf "$prefix"
  local dir="$src/$name-$ver-$1"
  rm -rf "$dir"; mkdir -p "$dir"
  tar -xf "$file" -C "$dir" --strip-components 1
  local sysroot; sysroot="$(xcrun --sdk "$sdk" --show-sdk-path)"
  local cc; cc="$(xcrun --sdk "$sdk" --find clang)"
  # libsodium's own dist-build/apple-xcframework.sh uses the same host triple for both.
  (cd "$dir" && ./configure --prefix="$prefix" --host=aarch64-apple-darwin23 \
      --disable-shared --enable-static --with-pic \
      CC="$cc" CFLAGS="-O2 -arch arm64 -isysroot $sysroot $minflag" \
      LDFLAGS="-arch arm64 -isysroot $sysroot $minflag" >/dev/null \
    && make -j"$jobs" >/dev/null 2>"$dir/make.err" && make install >/dev/null 2>>"$dir/make.err") \
    || { echo "deps-ios: the build failed; $dir/make.err:" >&2; tail -20 "$dir/make.err" >&2; exit 1; }
  # Built for the right platform, or the link fails late and obscurely.
  local want; [[ $sdk == iphonesimulator ]] && want=IOSSIMULATOR || want=IOS
  # LC_BUILD_VERSION's platform: 2 is iOS, 7 the iOS simulator.
  local got; got="$(otool -l "$prefix/lib/libsodium.a" | sed -n 's/^ *platform \([0-9]*\)$/\1/p' | sort -u | tr '\n' ' ' | sed 's/ $//')"
  case "$want:$got" in
    IOS:2|IOSSIMULATOR:7) ;;
    *) echo "deps-ios: $prefix/lib/libsodium.a has platform '$got', want $want" >&2; exit 1 ;;
  esac
  find "$prefix/lib" -name '*.dylib' -delete
  mkdir -p "$prefix/share/licenses/$name"
  cp "$dir/LICENSE" "$prefix/share/licenses/$name/"
  touch "$stamp"
}

build ios-sim-arm64 iphonesimulator "-mios-simulator-version-min=$IOS_MIN"
build ios-arm64 iphoneos "-miphoneos-version-min=$IOS_MIN"
echo "deps-ios: $root/build/deps/ios-sim-arm64, $root/build/deps/ios-arm64"
