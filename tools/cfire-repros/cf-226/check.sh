#!/usr/bin/env bash
# CF-226: ten suites, run twice with nothing changed. Fixed when the second run compiles no
# test runner (KEPT); RECOMPILED when it makes `u___test_main_*` objects again.
set -uo pipefail
cd "$(dirname "$0")" && rm -rf .cfire s*/.cfire
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
export CFIRE_CACHE_DIR="$tmp/cache"
cfire test --no-cache . 2>&1 | grep -E 'test suite\(s\)'
touch "$tmp/mark"; sleep 1
cfire test --no-cache . >/dev/null 2>&1
n=$(find . -path '*/.cfire/obj/*' -name 'u___test_main_*.o' -newer "$tmp/mark" | wc -l | tr -d ' ')
total=$(find . -path '*/.cfire/obj/*' -name 'u___test_main_*.o' | wc -l | tr -d ' ')
[[ $n == 0 ]] && echo "KEPT: no runner compiled again ($total runners kept)" || echo "RECOMPILED: $n of 10 runners compiled again ($total kept)"
