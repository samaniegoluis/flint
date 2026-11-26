#!/usr/bin/env bash
# Screenshots of the mobile app's page next to the design's screens, in both themes,
# with a headless Chromium (no npm needed).
#
#   scripts/mobile/shots.sh                 # → build/mobile/shots/<screen>.<theme>.{app,design}.png
#
# Each entry below: <name> <dev.html query> <design screen>. Chromium is
# $FLINT_CHROMIUM, else the newest headless shell in the Playwright cache
# (`npx playwright install chromium-headless-shell` puts one there).
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/shots"
mkdir -p "$out"

SHOTS=(
  "2-1-home machine=mac 2-1-home"
  "2-2-home machine=forge 2-2-home"
  "home-lock machine=win -"
  "home-off machine=tp -"
)

chrome="${FLINT_CHROMIUM:-}"
if [[ -z "$chrome" ]]; then
  chrome="$(find "$HOME/Library/Caches/ms-playwright" "$HOME/.cache/ms-playwright" -maxdepth 4 \
    -type f -name chrome-headless-shell 2>/dev/null | sort | tail -1 || true)"
fi
[[ -x "$chrome" ]] || { echo "shots: no headless Chromium; set FLINT_CHROMIUM" >&2; exit 1; }

port=$((20000 + RANDOM % 20000))
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$root" >/dev/null 2>&1 &
server=$!
trap 'kill $server 2>/dev/null' EXIT
for _ in $(seq 50); do
  curl -fs "http://127.0.0.1:$port/" >/dev/null 2>&1 && break
  sleep 0.1
done

base="http://127.0.0.1:$port"
shot() { # url file
  "$chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=390,844 --virtual-time-budget=4000 --screenshot="$2" "$1" >/dev/null 2>&1
  echo "  $(basename "$2")"
}

for entry in "${SHOTS[@]}"; do
  read -r name query design <<<"$entry"
  for theme in dark light; do
    shot "$base/src/drivers/mobile/ui/dev.html?bare&theme=$theme&$query" "$out/$name.$theme.app.png"
    if [[ "$design" != - ]]; then
      shot "$base/docs/mobile/design/screens/b/$design.$theme.html" "$out/$name.$theme.design.png"
    fi
  done
done
echo "shots: $out"
