#!/usr/bin/env bash
# CF-271: how many objects one build leaves for the package both executables share:
# one (ONCE), or one for each (error).
src="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R "$src/build.cf" "$src/one" "$src/two" "$src/common" "$src/extra" "$tmp/"
cd "$tmp" || exit 1
CFIRE_CACHE_DIR="$tmp/cache" cfire build --backend=cpp >build.log 2>&1 || { grep -m1 -E 'cfire/[A-Z-]+|error' build.log; exit 1; }
n="$(ls .cfire/obj | grep -c '^u_common__common_.*\.o$')"
if [[ "$n" == 1 ]]; then echo ONCE; else echo "error: the common package has $n objects"; fi
