#!/usr/bin/env bash
# CF-225: `cfire fix --only cfire/UNUSED-VAR` on a variable only written. Fixed when the
# suite still passes after the fix (PASS); open when the fix leaves a write to a name it
# renamed and the build fails.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cp "$here/build.cf" "$here/repro_test.cf" "$tmp/"
cd "$tmp" && cfire fix --only cfire/UNUSED-VAR . >/dev/null 2>&1
echo "after fix: $(grep -E 'why' repro_test.cf | tr -s ' ' | tr '\n' ';')"
cfire test --no-cache . 2>&1 | grep -E 'PASS \(|FAIL|error' | head -2
