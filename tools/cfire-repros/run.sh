#!/usr/bin/env bash
# Runs every cfire repro kept here (milestone 78) and prints one line per entry:
#   CF-NNN  fixed | open  <the line that decided it>
# Each folder is a workspace of its own (`cfire test .`); `fixed-when` holds the text
# whose presence in the output means the entry is fixed (most: "PASS ("; CF-098: the
# diagnostic that now rejects its code). Exit 0 always: the lines are the result.
#
#   tools/cfire-repros/run.sh              # every entry
#   tools/cfire-repros/run.sh cf-137 cf-208
# REPRO_BACKEND: cfire's codegen backend, `cpp` by default, the one Flint ships through
# (D-217); `c` is Flat-C11, what cfire picks by itself for a repro with no C++. The cache
# is off: cfire's does not tell the two apart.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
dirs=("$@")
[[ ${#dirs[@]} -eq 0 ]] && dirs=(cf-*)
echo "cfire: $(cfire --version 2>&1 | head -1)  os: $(uname -s)"
for d in "${dirs[@]}"; do
  d="${d%/}"
  # A folder with its own check.sh (CF-215: what the build leaves on disk) runs that.
  if [[ -x "$d/check.sh" ]]; then out="$("$d/check.sh" 2>&1)"; else out="$(cd "$d" && cfire test --no-cache "--backend=${REPRO_BACKEND:-cpp}" . 2>&1)"; fi
  want="$(cat "$d/fixed-when")"
  id="$(echo "$d" | tr a-z A-Z)"
  if grep -qF -- "$want" <<<"$out"; then verdict=fixed; else verdict=open; fi
  why="$(grep -v ': warning: ' <<<"$out" | grep -E -- '--- FAIL|PASS \(|FAIL \(|cfire/[A-Z-]+|error:|SHARED|COPIES|KEPT|RECOMPILED|LINKED|SAME|DIFFERS|SKIP|REUSED|RELINKED|No test suites|RETRIED|USED|PRIVATE|REDUNDANT|CLEAN|ONCE|REPEATED|failed to parse' | head -1)"
  printf '%-7s %-6s %s\n' "$id" "$verdict" "${why:0:150}"
  [[ -n "${REPRO_VERBOSE:-}" ]] && echo "$out"
done
exit 0
