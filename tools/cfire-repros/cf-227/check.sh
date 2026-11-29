#!/usr/bin/env bash
# CF-227: build an executable with an icon, verbose. Fixed when no unit has to retry
# without the precompiled header (USED); RETRIED when cfire notes "retrying without PCH",
# which is the PCH holding CFIRE_APP_ICON_PATH unquoted and the compile quoted.
set -uo pipefail
cd "$(dirname "$0")" && rm -rf .cfire build
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
export CFIRE_CACHE_DIR="$tmp/cache"
out="$(CFIRE_VERBOSE=1 cfire build 2>&1)"; rc=$?
n=$(grep -c 'retrying without PCH' <<<"$out")
[[ $rc != 0 ]] && { echo "error: build failed (rc $rc)"; grep -m3 -E 'error' <<<"$out"; exit 0; }
grep -q 'CFIRE_APP_ICON_PATH\|pch\|PCH' <<<"$out" || echo "note: no PCH line in the verbose log"
[[ $n == 0 ]] && echo "USED: no unit retried without the PCH" || echo "RETRIED: $n unit(s) retried without the PCH"
