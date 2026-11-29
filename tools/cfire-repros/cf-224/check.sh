#!/usr/bin/env bash
# CF-224: a `package main` type passed to another package's generic. Fixed when it builds
# without `pub` (CLEAN; `pub` on it is then rightly REDUNDANT-PUB); PRIVATE while it asks
# for a `pub` that the same build then calls redundant.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cp -R "$here/build.cf" "$here/repro_test.cf" "$here/core" "$tmp/"
bare="$(cd "$tmp" && cfire test --no-cache . 2>&1)"
if grep -q 'private to package' <<<"$bare"; then echo "PRIVATE: $(grep -m1 'private to package' <<<"$bare")"
elif grep -q 'PASS (' <<<"$bare"; then echo "CLEAN: no pub needed on a main type"
else echo "error: $(grep -m1 -E 'error|FAIL' <<<"$bare")"; fi
