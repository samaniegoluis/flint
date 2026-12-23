#!/usr/bin/env bash
# CF-215: fixed when the two suites share core's object (one compile), printed as SHARED.
# --no-bin-cache: a kept binary compiles nothing. Flat-C11 names the object u_pkg_core_*.
cd "$(dirname "$0")" && rm -rf a/.cfire b/.cfire .cfire
out="$(cfire test --no-cache --no-bin-cache --backend="${REPRO_BACKEND:-cpp}" . 2>&1)"
n=$(find . -path '*/.cfire/obj/*' \( -name '*u_core__core*.o' -o -name 'u_pkg_core_*.o' \) | wc -l | tr -d ' ')
if [[ $n == 1 ]]; then echo "SHARED: core compiled once"
else echo "error: core compiled $n times"; grep -m1 -E 'FAIL|cfire/[A-Z-]+' <<<"$out"; fi
