#!/usr/bin/env bash
# CF-275: KEPT once a struct can hold the opaque pointer `import c` returns.
cd "$(dirname "$0")"
out="$(cfire build --backend=c 2>&1)" && ./build/app || grep -m1 -E 'cfire/[A-Z-]+|error:' <<<"$out"
