#!/usr/bin/env bash
# Holds the cfire list together (docs/cfire-upstream.md and its resolved file):
#   - every ID from CF-001 to the last appears once, in one of the two files;
#   - the open file holds no resolved entry, the resolved file no open one;
#   - every CFIRE-UPSTREAM tag in the code, and every folder here, names an entry.
# Prints what is wrong and exits 1, or one line with the counts.
set -euo pipefail
cd "$(dirname "$0")/../.."
live=docs/cfire-upstream.md
done_=docs/cfire-upstream-resolved.md
ids() { grep -hoE '^### CF-[0-9]{3}' "$@" | cut -c5- | sort; }
bad=0
say() { [[ -z "$2" ]] || { echo "check-list: $1:" $2; bad=1; }; }
say "in the files twice" "$(ids "$live" "$done_" | uniq -d)"
last="$(ids "$live" "$done_" | tail -1 | cut -c4-)"
say "missing" "$(comm -23 <(seq -f 'CF-%03g' 1 "$((10#$last))") <(ids "$live" "$done_" | uniq))"
say "resolved, in the open file" "$(grep -E '^### CF-' "$live" | grep -F '`resolved' | cut -c5-10 || true)"
say "not resolved, in the resolved file" "$(grep -E '^### CF-' "$done_" | grep -vF '`resolved' | cut -c5-10 || true)"
tags="$(git grep -hE 'CFIRE-UPSTREAM: *CF-' -- src scripts windows packaging build.cf ui site tools |
  sed -E 's/.*CFIRE-UPSTREAM: *//' | grep -oE 'CF-[0-9]{3}' | sort -u)"
say "tagged in the code with no entry" "$(comm -23 <(echo "$tags") <(ids "$live" "$done_" | uniq))"
say "a repro with no entry" "$(comm -23 <(command ls -d tools/cfire-repros/cf-*/ | xargs -n1 basename | tr a-z A-Z | sort) <(ids "$live" "$done_" | uniq))"
[[ $bad == 0 ]] || exit 1
echo "check-list: $(ids "$live" | wc -l | tr -d ' ') open or staying, $(ids "$done_" | wc -l | tr -d ' ') resolved, $(echo "$tags" | wc -l | tr -d ' ') tagged in the code"
