#!/usr/bin/env bash
# The relay's client on the Mac (mobile milestone 14): scripts/mobile/link-check, the
# core's envelope and relay client over the Apple socket (URLSessionWebSocketTask) with
# the Mac's libsodium, against a flint-vault-server on loopback with a throwaway data
# folder. This script starts the server, registers the machine and pairs a device
# through the routes (relay-pair.sh), then runs the check as both ends: connecting with each
# end's token, a message each way, the mailbox after a reconnect and its acks, a repeat,
# a wrong token, a machine not registered, no server, and unpairing (`relay remove`).
#
#   scripts/mobile/link-e2e.sh
#
# Builds the server and the check first unless FLINT_SERVER_BIN or FLINT_LINK_BIN names
# them. macOS only: the socket is Apple's.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$root/scripts/env.sh"
[[ "$(uname -s)" == Darwin ]] || { echo "link-e2e: macOS only (the socket is URLSession's)" >&2; exit 2; }
bin="${FLINT_SERVER_BIN:-$root/build/flint-vault-server}"
check_bin="${FLINT_LINK_BIN:-$root/build/mobile/link-check}"
[[ -n "${FLINT_SERVER_BIN:-}" ]] || (cd "$root" && cfire build flint-vault-server >/dev/null)
[[ -n "${FLINT_LINK_BIN:-}" ]] || (cd "$root/scripts/mobile/link-check" && cfire build >/dev/null)

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-link-e2e.XXXXXX")"
pid=""
cleanup() {
  local st=$?
  [[ -n "$pid" ]] && kill "$pid" 2>/dev/null || true
  rm -rf "$tmp"
  exit "$st"
}
trap cleanup EXIT

port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
machine="$(python3 -I -c 'import secrets; print(secrets.token_hex(16))')"
log="$tmp/log"
mkdir -p "$tmp/data"
FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$port" FLINT_VAULT_DATA="$tmp/data" \
  FLINT_VAULT_RELAY_PING_MS=1000 "$bin" serve >"$log" 2>&1 &
pid=$!
for _ in $(seq 100); do grep -q listening "$log" 2>/dev/null && break; sleep 0.1; done
grep -q listening "$log" || { echo "link-e2e: the server did not start:"; cat "$log"; exit 1; }
base="http://127.0.0.1:$port"

FLINT_RELAY_TOKEN="$token" "$root/scripts/mobile/relay-pair.sh" "$base" "$machine" "$tmp/pair"
device="$(cat "$tmp/pair/device")"
phone_token="$(cat "$tmp/pair/phone-token")"

handoff="$tmp/handoff"
: >"$handoff"
(
  for _ in $(seq 600); do [[ "$(cat "$handoff" 2>/dev/null)" == remove ]] && break; sleep 0.1; done
  if [[ "$(cat "$handoff" 2>/dev/null)" == remove ]]; then
    FLINT_VAULT_DATA="$tmp/data" "$bin" relay remove "$device" --yes >/dev/null
    printf done >"$handoff"
  fi
) &
remover=$!

st=0
FLINT_LINK_BASE="$base" FLINT_LINK_TOKEN="$token" FLINT_LINK_PHONE="$phone_token" \
  FLINT_LINK_MACHINE="$machine" FLINT_LINK_DEVICE="$device" FLINT_LINK_HANDOFF="$handoff" \
  "$check_bin" || st=$?
kill "$remover" 2>/dev/null || true
wait "$remover" 2>/dev/null || true

if grep -qE "$token|$phone_token" "$log"; then
  echo "FAIL the server's log holds a token"
  st=1
else
  echo "ok   the server's log holds no token"
fi
if [[ $st -ne 0 ]]; then
  echo "--- the server's relay lines (rule 9: read before rerunning)"
  grep -E 'relay|/v1/relay' "$log" | grep -v PREFER-ENUM || true
fi
exit "$st"
