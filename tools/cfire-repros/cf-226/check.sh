#!/usr/bin/env bash
# CF-226: ten suites, run twice with nothing changed. Fixed when the second run compiles no
# test runner (KEPT); RECOMPILED when it makes `u___test_main_*` objects again.
set -uo pipefail
# Since v0.13.3 `--no-cache` keeps the compiled binary (86dfb2d); `--no-bin-cache` rebuilds it,
# so the second run below asks the object layer, not the binary cache.
nc=--no-cache; cfire test --help 2>&1 | grep -q -- --no-bin-cache && nc=--no-bin-cache
cd "$(dirname "$0")" && rm -rf .cfire s*/.cfire
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
export CFIRE_CACHE_DIR="$tmp/cache"
cfire test $nc . 2>&1 | grep -E 'test suite\(s\)'
touch "$tmp/mark"; sleep 1
cfire test $nc . >/dev/null 2>&1
n=$(find . -path '*/.cfire/obj/*' -name 'u___test_main_*.o' -newer "$tmp/mark" | wc -l | tr -d ' ')
total=$(find . -path '*/.cfire/obj/*' -name 'u___test_main_*.o' | wc -l | tr -d ' ')
[[ $n == 0 ]] && echo "KEPT: no runner compiled again ($total runners kept)" || echo "RECOMPILED: $n of 10 runners compiled again ($total kept)"
