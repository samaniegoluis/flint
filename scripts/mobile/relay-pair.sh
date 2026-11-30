#!/usr/bin/env bash
# Pairs a throwaway device with a machine on a relay, through the routes of protocol §7.2
# (mobile milestone 14), for link-e2e.sh and `sim.sh --check relay`: registers the
# machine, makes a pairing, sends the phone's offer (an invented sealed payload: the
# server never reads it), confirms. The vault token comes from $FLINT_RELAY_TOKEN and
# reaches curl through a config on stdin, never its command line.
#
#   FLINT_RELAY_TOKEN=… scripts/mobile/relay-pair.sh <base> <machine> <out-dir>
#
# Writes <out-dir>/device and <out-dir>/phone-token (0600). Exit 1 on a status not the
# protocol's.
set -euo pipefail
[[ $# -eq 3 ]] || { echo "usage: relay-pair.sh <base> <machine> <out-dir>" >&2; exit 2; }
base="$1"; machine="$2"; out="$3"
[[ -n "${FLINT_RELAY_TOKEN:-}" ]] || { echo "relay-pair: FLINT_RELAY_TOKEN is not set" >&2; exit 2; }
pairing="$(python3 -I -c 'import secrets; print(secrets.token_hex(16))')"

api() {  # <method> <path> [body]
  local args=(-s -X "$1" "$base$2" -H 'Content-Type: application/json' -w '\n%{http_code}')
  [[ $# -ge 3 ]] && args+=(--data "$3")
  printf 'header = "Authorization: Bearer %s"\n' "$FLINT_RELAY_TOKEN" | curl -K - "${args[@]}"
}
status_of() { tail -1 <<<"$1"; }

r="$(api POST "/v1/relay/machines/$machine")"
[[ "$(status_of "$r")" == 200 ]] || { echo "relay-pair: registering the machine: $(status_of "$r")" >&2; exit 1; }
now_ms="$(python3 -I -c 'import time; print(int(time.time()*1000))')"
r="$(api POST /v1/relay/pairings "{\"machine\":\"$machine\",\"pairing\":\"$pairing\",\"expires\":$((now_ms + 60000))}")"
[[ "$(status_of "$r")" == 201 ]] || { echo "relay-pair: the pairing: $(status_of "$r")" >&2; exit 1; }
# The phone's offer: no token, the pairing id is the capability.
offer="$(curl -s -X POST "$base/v1/relay/pairings/$pairing/offer" -H 'Content-Type: application/json' --data '{"sealed":"cmVsYXktcGFpcg"}')"
device="$(python3 -I -c 'import json,sys; print(json.load(sys.stdin)["device"])' <<<"$offer")"
r="$(api POST "/v1/relay/pairings/$pairing/confirm" "{\"device\":\"$device\"}")"
[[ "$(status_of "$r")" == 200 ]] || { echo "relay-pair: confirming: $(status_of "$r")" >&2; exit 1; }
mkdir -p "$out"
umask 077
printf '%s' "$device" >"$out/device"
python3 -I -c 'import json,sys; sys.stdout.write(json.load(sys.stdin)["token"])' <<<"$offer" >"$out/phone-token"
