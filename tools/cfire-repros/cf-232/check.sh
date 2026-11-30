#!/usr/bin/env bash
# CF-232: fixed when the importer's suite (user) no longer runs model's [auto] round-trip,
# printed as ONCE; REPEATED while it does. model's own suite keeps its [auto] either way.
cd "$(dirname "$0")"
out="$(cfire test --no-cache user/user_test.cf 2>&1)"
grep -E 'PASS \(|FAIL' <<<"$out"
if grep -q '\[auto\] json round-trip: Host' <<<"$out"; then
  echo "REPEATED: user's suite runs model's [auto] json round-trip: Host"
else
  echo "ONCE: only model's suite runs its round-trip"
fi
