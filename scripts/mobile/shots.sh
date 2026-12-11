#!/usr/bin/env bash
# Screenshots of the mobile app's page next to the design's screens, in both themes,
# with a headless Chromium (no npm needed).
#
#   scripts/mobile/shots.sh [filter]        # → build/mobile/shots/<screen>.<theme>.{app,design}.png
#                                           # filter: only screens whose name contains it
#   FLINT_LANG=es scripts/mobile/shots.sh   # the page in Spanish (milestone 10): <screen>.<theme>.es.app.png
#
# Each entry below: <name> <dev.html query> <design screen>. Chromium is
# $FLINT_CHROMIUM, else the newest headless shell in the Playwright cache
# (`npx playwright install chromium-headless-shell` puts one there).
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/build/mobile/shots"
mkdir -p "$out"

# The page's query: scenario= picks the fake's data (backend/fake.js), go= walks the
# flow to the screen (js/dev.js), freeze=faceid stops it at the Face ID step.
M=go=open:req-1                     # the Mac's request, from home
R=go=open:req-1,allow,next          # the Mac's answered, then forge's root request
P=scenario=pair\&go=pair             # nothing paired yet: the paste screen (milestone 16)
SHOTS=(
  "2-1-home scenario=home&machine=mac 2-1-home"
  "2-2-home scenario=home&machine=forge 2-2-home"
  "4-4-vault-locked scenario=home&machine=win 4-4-vault-locked"
  "home-off scenario=home&machine=tp -"
  "8-1-nothing-to-show scenario=quiet 8-1-nothing-to-show"
  "4-3-expired scenario=expiring&go=open:req-1 4-3-expired"
  "home-scopes scenario=scopes&machine=mac -"
  "6-1-scope-vault scenario=scopes&machine=mac&go=grant:g-r -"
  "3-2-ticket $M 3-2-ticket"
  "3-2a-allow-once $M,dur:once 3-2a-allow-once"
  "3-2b-allow-15-min $M,dur:15m 3-2b-allow-15-min"
  "3-2c-allow-1-h $M,dur:1h 3-2c-allow-1-h"
  "3-2d-allow-4-h $M,dur:4h 3-2d-allow-4-h"
  "3-2e-allow-until-locked $M,dur:lock 3-2e-allow-until-locked"
  "3-3-face-id $M,dur:1h,allow&freeze=faceid 3-3-face-id"
  "3-4-allowed $M,dur:1h,allow 3-4-allowed"
  "3-4b-allowed-once $M,allow 3-4b-allowed-once"
  "3-4b-allowed-for-15-minutes $M,dur:15m,allow 3-4b-allowed-for-15-minutes"
  "3-4b-allowed-for-4-hours $M,dur:4h,allow 3-4b-allowed-for-4-hours"
  "3-4b-allowed-until-locked $M,dur:lock,allow 3-4b-allowed-until-locked"
  "3-6-after-later $M,later 3-6-after-later"
  "4-1-root-ticket $R 4-1-root-ticket"
  "4-1b-root-face-id $R,dur:5m,hold&freeze=faceid 4-1b-root-face-id"
  "4-1c-ran-as-root-once $R,hold 4-1c-ran-as-root-once"
  "4-1c-root-for-5-minutes $R,dur:5m,hold 4-1c-root-for-5-minutes"
  "4-2-denied $R,deny 4-2-denied"
  "1-0-first-run scenario=pair 1-0-first-run"
  "1-1p-paste $P,link:ok 1-1p-paste"
  "1-1e-expired $P,link:expired,continue 1-1e-expired"
  "1-1e-not-a-flint-link $P,link:notflint,continue 1-1e-not-a-flint-link"
  "1-1e-newer-flint $P,link:newer,continue 1-1e-newer-flint"
  "1-1e-not-https $P,link:https,continue 1-1e-not-https"
  "1-1e-unreachable $P,link:unreach,continue 1-1e-unreachable"
  "1-1e-used-first $P,link:used,continue 1-1e-used-first"
  "pair-busy $P,link:busy,continue -"
  "1-2a-code $P,link:ok,continue 1-2a-code"
  "1-2-paired $P,link:ok,continue,confirm 1-2-paired"
  "1-2x-ended $P,link:ok,continue,reject 1-2x-ended"
  "1-2x-ended-the-pairing-ran-out $P,link:ok,continue,timeout 1-2x-ended-the-pairing-ran-out"
  "pair-ended-phone $P,link:ok,continue,nomatch -"
  "1-3-second-machine scenario=paired&machine=mac 1-3-second-machine"
  "1-1p-paste-2-of-2 scenario=paired&machine=mac&go=pair 1-1p-paste-2-of-2"
  "1-1r-already-paired scenario=paired&machine=mac&go=pair,link:ok 1-1r-already-paired"
  "1-2r-paired-again scenario=paired&machine=mac&go=pair,link:ok,continue,confirm 1-2r-paired-again"
  "6-1-active-grant scenario=home&machine=forge&go=grant:g-2 6-1-active-grant"
  "6-2-stop scenario=home&machine=forge&go=grant:g-2,stopask 6-2-stop"
  "6-3-stopped scenario=home&machine=forge&go=grant:g-2,stopask,stopyes 6-3-stopped"
  "6-1-live scenario=home&machine=forge&go=grant:g-2,wait:100,run:g-2=pg_dump,wait:100 -"
  "5-1-log scenario=home&machine=mac&go=log,wait:100 5-1-log"
  "5-1-log-7-days scenario=home&machine=mac&go=log,query,period:7d,apply,wait:100 -"
  "5-1g-grant-log scenario=home&machine=forge&go=grant:g-2,wait:100,grantlog,wait:100 5-1g-grant-log"
  "5-2-query scenario=home&machine=mac&go=log,wait:100,query,period:7d,pick:hosts=prod-api-01,pick:hosts=db1,pick:callers=Claude%20Code,pick:outcomes=failed,wait:200 5-2-query"
  "5-3-event scenario=home&machine=mac&go=log,wait:100,event:897 5-3-event"
  "5-3b-event-grant-ended scenario=home&machine=mac&go=log,wait:100,event:894 5-3b-event-grant-ended"
  "5-3s-grant-stopped scenario=home&machine=mac&go=log,wait:100,event:895 5-3s-grant-stopped"
  "5-4-loading scenario=home&machine=forge&go=hold:forge,log 5-4-loading"
  "5-5-empty scenario=home&machine=win&go=state:win=idle,wait:50,log,wait:100 5-5-empty"
  "5-6-machine-off scenario=home&machine=tp&go=log 5-6-machine-off"
  "5-6b-no-answer scenario=home&machine=mac&go=mute:mac,log,wait:600 5-6b-no-answer"
  "8-2-settings scenario=settings&go=settings,wait:100 8-2-settings"
  "8-4-machine scenario=settings&go=settings,machine:forge -"
  "8-4-unpair scenario=settings&go=settings,machine:forge,unpairask 8-4-unpair"
  "8-5-language scenario=settings&go=settings,language,wait:100 8-5-language"
)
# B3.5 (the ticket pulled halfway down) is a gesture, not a state: flow.mjs drives it.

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
lang="${FLINT_LANG:-en}"
[[ "$lang" == en || "$lang" == es ]] || { echo "shots: FLINT_LANG is en or es" >&2; exit 2; }
suffix="$([[ "$lang" == en ]] && echo "" || echo ".$lang")"
shot() { # url file
  "$chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=390,844 --virtual-time-budget=6000 --screenshot="$2" "$1" >/dev/null 2>&1
  echo "  $(basename "$2")"
}

for entry in "${SHOTS[@]}"; do
  read -r name query design <<<"$entry"
  [[ -n "${1:-}" && "$name" != *"$1"* ]] && continue
  for theme in dark light; do
    shot "$base/src/drivers/mobile/ui/dev.html?bare&theme=$theme&lang=$lang&$query" "$out/$name.$theme$suffix.app.png"
    if [[ "$design" != - && "$lang" == en ]]; then
      shot "$base/docs/mobile/design/screens/b/$design.$theme.html" "$out/$name.$theme.design.png"
    fi
  done
done
echo "shots: $out"
