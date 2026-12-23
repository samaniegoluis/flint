#!/usr/bin/env bash
# Builds the Flint desktop app: the page (ui/, React + Vite), then the executable,
# then puts the page where the executable looks for it.
#
#   scripts/build-gui.sh          # → build/gui/Flint.app on macOS, build/gui/Flint + build/gui/ui on Linux,
#                                 #   build/gui/Flint.exe + ui + WebView2Loader.dll on Windows (MSYS2)
#
# The app lives in build/gui, not build/: macOS file systems ignore case, so
# build/Flint and the CLI's build/flint would be the same file.
#
# On macOS the page goes into Flint.app/Contents/Resources/ui and the bundle is
# signed again ad hoc, because adding files invalidates cfire's signature.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
. "$root/scripts/env.sh"

# Without Node (the Linux check container), a page built beforehand is used as is:
# it is the same HTML, CSS and JS on every platform.
if command -v npm >/dev/null; then
  if [[ ! -d ui/node_modules ]]; then
    (cd ui && npm ci --no-audit --no-fund)
  fi
  (cd ui && npm run build)
elif [[ -f ui/dist/index.html ]]; then
  echo "build-gui: no npm; using the page already in ui/dist"
else
  echo "build-gui: needs npm to build ui/, or a built ui/dist" >&2
  exit 1
fi

# CFIRE-UPSTREAM: CF-264
# The app as Objective-C++ on macOS, its Objective-C classes compiled once, apart: see
# src/adapters/pkgconfig/darwin-app/flint-native-gui.pc.
if [[ "$(uname -s)" == Darwin ]]; then
  runtime="$(cd "$(dirname "$(realpath "$(command -v cfire)")")/../share/cfire/runtime" && pwd)"
  mkdir -p build/objc
  for mm in src/adapters/uievents/native/flint_gui_classes.mm src/adapters/relaysocket/native/flint_apple_ws_class.mm; do
    xcrun clang++ -std=c++2b -x objective-c++ -fobjc-arc -O2 -mmacosx-version-min=13.3 -DFLINT_OBJC_APART \
      -I"$runtime" -c "$mm" -o "build/objc/$(basename "$mm" .mm).o"
  done
  rm -f build/objc/flint_objc.a
  xcrun ar rcs build/objc/flint_objc.a build/objc/*.o
  export PKG_CONFIG_PATH="$root/src/adapters/pkgconfig/darwin-app:$PKG_CONFIG_PATH"
fi

# FLINT_CFIRE_BUILD_FLAGS: scripts/package.sh links a release build (--portable).
cfire build ${FLINT_CFIRE_BUILD_FLAGS:-} FlintGui

# An app built as plain C++ runs, with Touch ID, the phone and the monitor windows
# answering "unavailable" (CF-264): so it is a failed build here.
if [[ "$(uname -s)" == Darwin ]]; then
  symbols="$(nm build/gui/Flint.app/Contents/MacOS/Flint)"
  for class in LAContext FlintAppDelegate FlintMonitorWindow FlintRelaySocketDelegate; do
    if [[ "$symbols" != *"_OBJC_CLASS_\$_$class"* ]]; then
      echo "build-gui: the app has no $class: it was not built as Objective-C++ (CF-264)" >&2
      exit 1
    fi
  done
fi

case "$(uname -s)" in
  Darwin)
    res="build/gui/Flint.app/Contents/Resources"
    rm -rf "$res/ui"
    # A build from source is never a package (milestone 52): only scripts/package.sh's
    # copy carries install-kind (how Flint updates), the CLI in Helpers (the flint
    # command's offer) and the licences. A bundle an older package.sh left them in
    # would pass for a packaged app.
    rm -rf "$res/install-kind" "$res/licenses" "build/gui/Flint.app/Contents/Helpers"
    mkdir -p "$res"
    cp -R ui/dist "$res/ui"
    # The microphone of an RDP tab (milestone 60): macOS ends an app that asks for it
    # with no reason in its Info.plist, which cfire cannot write (CF-183).
    plist="build/gui/Flint.app/Contents/Info.plist"
    /usr/libexec/PlistBuddy -c "Delete :NSMicrophoneUsageDescription" "$plist" 2>/dev/null || true
    /usr/libexec/PlistBuddy -c "Add :NSMicrophoneUsageDescription string Flint passes your microphone to a remote desktop when its host has the microphone turned on." "$plist"
    codesign --force --deep -s - build/gui/Flint.app >/dev/null 2>&1 || echo "build-gui: ad-hoc signing failed" >&2
    echo "build-gui: build/gui/Flint.app"
    ;;
  MINGW*|MSYS*)
    rm -rf build/gui/ui
    cp -R ui/dist build/gui/ui
    # WebView2Loader.dll beside the app: without it cfire finds no WebView2 runtime
    # (docs/cfire-windows.md, W-10). windows/bin/env.sh says where it is.
    if [[ -f "${FLINT_WV2:-}/WebView2Loader.dll" ]]; then
      cp "$FLINT_WV2/WebView2Loader.dll" build/gui/
    else
      echo "build-gui: no WebView2Loader.dll (FLINT_WV2); the window will stay black" >&2
    fi
    echo "build-gui: build/gui/Flint.exe (page in build/gui/ui)"
    ;;
  *)
    rm -rf build/gui/ui
    cp -R ui/dist build/gui/ui
    echo "build-gui: build/gui/Flint (page in build/gui/ui)"
    ;;
esac
