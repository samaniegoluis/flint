#!/usr/bin/env bash
# The C++ compiler for the app's builds, through CFIRE_CXX: clang++ with two fixes for
# cfire 0.12.7's iOS builds. sim.sh and device.sh set CFIRE_CXX to this script; by hand:
#   CFIRE_CXX="$PWD/scripts/mobile/cxx.sh" cfire build --target ios-sim
#
# CFIRE-UPSTREAM: CFI-002
# 1. cfire keeps the iOS sysroot as one flag with its quotes (`"<sdk>"`) and quotes it
#    again when it reads a header for `import cpp`, so clang looks for a sysroot whose
#    name starts with `"` and finds no SDK header. The quotes are taken out here.
#
# CFIRE-UPSTREAM: CFI-003
# 2. A simulator app takes its entitlements from a `__TEXT,__entitlements` section, as
#    Xcode links it; cfire's `--entitlements` signs them in, and the simulator then
#    refuses to launch the app. With FLINT_MOBILE_ENTITLEMENTS set, the link step gets
#    that section (the simulator's keychain group, sim.entitlements).
args=()
link=1
for a in "$@"; do
  if [[ "$a" == \"*\" ]]; then a="${a#\"}"; a="${a%\"}"; fi
  [[ "$a" == -c || "$a" == -fsyntax-only || "$a" == -E ]] && link=0
  args+=("$a")
done
if (( link )) && [[ -n "${FLINT_MOBILE_ENTITLEMENTS:-}" ]]; then
  args+=("-Wl,-sectcreate,__TEXT,__entitlements,$FLINT_MOBILE_ENTITLEMENTS")
fi
exec "${FLINT_MOBILE_REAL_CXX:-clang++}" "${args[@]}"
