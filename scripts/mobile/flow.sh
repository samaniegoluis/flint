#!/usr/bin/env bash
# The approval flow, clicked through by a script: Allow (1 hour), Later by a swipe,
# Deny, and the root hold (2 s), in a headless Chromium driven over the DevTools
# protocol (scripts/mobile/flow.mjs: Node's own WebSocket, no npm).
#
#   scripts/mobile/flow.sh          # exit 0 when every check passes
#   FLINT_LANG=es scripts/mobile/flow.sh   # the same in Spanish (milestone 10): en (default) or es
#
# Chromium is $FLINT_CHROMIUM, else the newest headless shell in the Playwright cache,
# as for shots.sh.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"

chrome="${FLINT_CHROMIUM:-}"
if [[ -z "$chrome" ]]; then
  chrome="$(find "$HOME/Library/Caches/ms-playwright" "$HOME/.cache/ms-playwright" -maxdepth 4 \
    -type f -name chrome-headless-shell 2>/dev/null | sort | tail -1 || true)"
fi
[[ -x "$chrome" ]] || { echo "flow: no headless Chromium; set FLINT_CHROMIUM" >&2; exit 1; }

port=$((20000 + RANDOM % 20000))
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$root/src/drivers/mobile/ui" >/dev/null 2>&1 &
server=$!
trap 'kill $server 2>/dev/null' EXIT
for _ in $(seq 50); do
  curl -fs "http://127.0.0.1:$port/" >/dev/null 2>&1 && break
  sleep 0.1
done

# The browser's clock reads midday whatever the hour here: the page's sample log is
# "minutes ago" and its log shows today's lines, so right after midnight some were
# yesterday's and the check did not find them. POSIX's sign: UTC-3 is three hours ahead.
off=$((12 - 10#$(date -u +%H)))
export TZ="MID$((-off))"

node "$root/scripts/mobile/flow.mjs" "$chrome" "http://127.0.0.1:$port" "${FLINT_LANG:-en}"
