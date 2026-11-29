#!/usr/bin/env bash
# The relay on the real flint-vault-server (mobile milestones 11 and 13, protocol §7): a
# server on a loopback port with a throwaway data folder and a 1 s ping, driven as a
# desktop and phones would by scripts/mobile/relay-run.py (pairing, two sockets, a
# message both ways at once and from the mailbox, the state slot, caps, a wrong token,
# an expired pairing, unpairing, a silent end dropped), the server's `relay` commands,
# and curl for the vault routes beside it. Builds the server first unless
# FLINT_SERVER_BIN names one. With FLINT_SERVER_IMAGE, the same checks run against that
# Docker image (scripts/mobile/server-image.sh builds it).
#
#   scripts/mobile/relay-e2e.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$root/scripts/env.sh"
bin="${FLINT_SERVER_BIN:-$root/build/flint-vault-server}"
image="${FLINT_SERVER_IMAGE:-}"
if [[ -z "${FLINT_SERVER_BIN:-}" && -z "$image" ]]; then
  (cd "$root" && cfire build flint-vault-server >/dev/null)
fi

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-relay-e2e.XXXXXX")"
pid=""
run_pid=""
container=""
cleanup() {
  local st=$?
  [[ -n "$run_pid" ]] && kill "$run_pid" 2>/dev/null || true
  [[ -n "$pid" ]] && kill "$pid" 2>/dev/null || true
  [[ -n "$container" ]] && docker rm -f "$container" >/dev/null 2>&1 || true
  rm -rf "$tmp"
  exit "$st"
}
trap cleanup EXIT

pass=0
fail=0
check() {  # <name> <expected> <actual>
  if [[ "$2" == "$3" ]]; then
    pass=$((pass + 1)); echo "ok   $1"
  else
    fail=$((fail + 1)); echo "FAIL $1: expected [$2], got [$3]"
  fi
}

port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
ping_ms=1000
log="$tmp/log"
if [[ -n "$image" ]]; then
  container="flint-relay-e2e-$$"
  docker run -d --name "$container" -p "127.0.0.1:$port:8787" -e FLINT_VAULT_TOKEN="$token" \
    -e FLINT_VAULT_RELAY_PING_MS="$ping_ms" "$image" >/dev/null
  (docker logs -f "$container" >"$log" 2>&1 &)
  server() { docker exec "$container" flint-vault-server "$@"; }
else
  mkdir -p "$tmp/data"
  FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$port" FLINT_VAULT_DATA="$tmp/data" \
    FLINT_VAULT_RELAY_PING_MS="$ping_ms" "$bin" serve >"$log" 2>&1 &
  pid=$!
  server() { FLINT_VAULT_DATA="$tmp/data" "$bin" "$@"; }
fi
for _ in $(seq 100); do grep -q listening "$log" 2>/dev/null && break; sleep 0.1; done
grep -q listening "$log" || { echo "the server did not start:"; cat "$log"; exit 1; }

check "a server nobody paired with lists no device" "[]" "$(server relay devices --json)"

# The run, in the background: it stops for `relay remove` (the handoff file names the
# device), then goes on.
handoff="$tmp/handoff"
: >"$handoff"
FLINT_RELAY_TOKEN="$token" FLINT_RELAY_RUN_HANDOFF="$handoff" FLINT_VAULT_RELAY_PING_MS="$ping_ms" \
  python3 -I "$root/scripts/mobile/relay-run.py" "http://127.0.0.1:$port" >"$tmp/run.out" 2>&1 &
run_pid=$!
for _ in $(seq 600); do [[ -s "$handoff" ]] && break; kill -0 "$run_pid" 2>/dev/null || break; sleep 0.1; done
device="$(cat "$handoff")"
if [[ -n "$device" ]]; then
  listed="$(server relay devices --json | python3 -I -c 'import json,sys; print(",".join(d["device"] for d in json.load(sys.stdin)))')"
  check "relay devices lists the paired phone" "$device" "$listed"
  check "relay devices shows no token hash" "no" "$(server relay devices --json | grep -q token_hash && echo yes || echo no)"
  check "relay remove takes a prefix" "device $device removed" "$(server relay remove "${device:0:8}" --yes)"
  check "and it is gone" "[]" "$(server relay devices --json)"
  echo -n done >"$handoff"
fi
run_status=0
wait "$run_pid" || run_status=$?
run_pid=""
cat "$tmp/run.out"
run_line="$(tail -1 "$tmp/run.out")"
check "the scripted relay run" "0" "$run_status"

# The vault routes beside it answer as before.
check "GET /v1/relay/ws without an upgrade: 404 after the token" "404" \
  "$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $token" "http://127.0.0.1:$port/v1/relay/ws")"
check "POST /v1/vault: 405" "405" \
  "$(curl -s -o /dev/null -w '%{http_code}' -X POST -H "Authorization: Bearer $token" "http://127.0.0.1:$port/v1/vault")"
check "POST /v1/vault: Allow kept" "GET, PUT" \
  "$(curl -s -D - -o /dev/null -X POST -H "Authorization: Bearer $token" "http://127.0.0.1:$port/v1/vault" | tr -d '\r' | awk -F': ' 'tolower($1)=="allow"{print $2}')"
check "an empty server's vaults: 200" "200" \
  "$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $token" "http://127.0.0.1:$port/v1/vaults")"

sleep 0.3
check "the log has the 101s and the closes" "yes" "$(grep -q ' 101 relay phone' "$log" && grep -q ' 101 relay desktop' "$log" && grep -q 'relay socket phone' "$log" && echo yes || echo no)"
check "the log names the cap, a bad frame and the missed pings" "yes" "$(grep -q 'message too large' "$log" && grep -q 'not json' "$log" && grep -q 'missed pings' "$log" && echo yes || echo no)"
check "the log has no token, no box and no offer" "no" "$(grep -qE "$token|Ym94|c2VhbGVk" "$log" && echo yes || echo no)"

if [[ $fail -gt 0 ]]; then
  echo "--- the server's relay lines (rule 9: read before rerunning)"
  grep -E 'relay|/v1/relay' "$log" | grep -v PREFER-ENUM || true
fi
echo "$pass passed, $fail failed (the run: $run_line)"
[[ $fail -eq 0 ]]
