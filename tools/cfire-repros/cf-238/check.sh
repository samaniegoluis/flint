#!/usr/bin/env bash
# CF-238: fixed when a and b share core's object although b has a private `helper` like
# core's (ONCE); open while core compiles once per header variant (COPIES).
cd "$(dirname "$0")" && rm -rf a/.cfire b/.cfire .cfire
cfire test --no-cache . 2>&1 | grep -E 'PASS \(|FAIL'
n=$(find . -path '*/.cfire/obj/*' -name 'u_core__core_*.o' | wc -l | tr -d ' ')
[[ $n == 1 ]] && echo "ONCE: core compiled once" || echo "COPIES: core compiled $n times"
