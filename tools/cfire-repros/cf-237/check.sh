#!/usr/bin/env bash
# CF-237: fixed when a constant added to core/extra.cf, which a/ never names, leaves a's
# unit and core's other file compiled (KEPT); open while both compile again (RECOMPILED).
# Runs on a copy in a temp folder, twice: as it is, then with one more `pub` constant.
set -u
w="$(mktemp -d)"; cp -R "$(dirname "$0")/src/." "$w/"; cd "$w"
cfire test --no-cache . 2>&1 | grep -E 'PASS \(|FAIL'
before="$(find . -path '*/.cfire/obj/*' \( -name 'u_a__a_5ftest_*.o' -o -name 'u_core__core_*.o' \) | sort)"
printf '\npub OTHER: i64 = 2\n' >> core/extra.cf
cfire test --no-cache . 2>&1 | grep -E 'PASS \(|FAIL'
after="$(find . -path '*/.cfire/obj/*' \( -name 'u_a__a_5ftest_*.o' -o -name 'u_core__core_*.o' \) | sort)"
new=$(comm -13 <(echo "$before") <(echo "$after") | grep -c . )
cd / && rm -rf "$w"
[[ $new == 0 ]] && echo "KEPT: a's unit and core.cf reused" || echo "RECOMPILED: $new unit(s) that never name the new constant compiled again"
