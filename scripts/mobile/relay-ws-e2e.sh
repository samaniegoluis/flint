#!/usr/bin/env bash
# The relay's WebSocket on the real flint-vault-server (mobile milestone 11): a server on
# a loopback port with a throwaway data folder, driven by scripts/mobile/ws-client.py
# (the token in Authorization at the upgrade) and by curl for the vault routes beside it.
# Builds the server first unless FLINT_SERVER_BIN names one. With FLINT_SERVER_IMAGE, the
# same checks run against that Docker image (scripts/server-image.sh builds it).
#
#   scripts/mobile/relay-ws-e2e.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$root/scripts/env.sh"
bin="${FLINT_SERVER_BIN:-$root/build/flint-vault-server}"
image="${FLINT_SERVER_IMAGE:-}"
if [[ -z "${FLINT_SERVER_BIN:-}" && -z "$image" ]]; then
  (cd "$root" && cfire build flint-vault-server >/dev/null)
fi
client="$root/scripts/mobile/ws-client.py"

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-relay-ws.XXXXXX")"
pid=""
container=""
cleanup() {
  local st=$?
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
field() { python3 -I -c 'import json,sys; v=json.loads(sys.argv[1]).get(sys.argv[2]); print(json.dumps(v) if isinstance(v,list) else v)' "$1" "$2"; }

port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
log="$tmp/log"
if [[ -n "$image" ]]; then
  container="flint-relay-ws-$$"
  docker run -d --name "$container" -p "127.0.0.1:$port:8787" -e FLINT_VAULT_TOKEN="$token" "$image" >/dev/null
  (docker logs -f "$container" >"$log" 2>&1 &)
else
  FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$port" FLINT_VAULT_DATA="$tmp/data" "$bin" serve >"$log" 2>&1 &
  pid=$!
fi
for _ in $(seq 100); do grep -q listening "$log" 2>/dev/null && break; sleep 0.1; done
grep -q listening "$log" || { echo "the server did not start:"; cat "$log"; exit 1; }

ws="ws://127.0.0.1:$port/v1/relay/ws"
export FLINT_RELAY_TOKEN="$token"
out="$("$client" "$ws" echo hello "second message")"
check "upgrade with the vault token" "HTTP/1.1 101 Switching Protocols" "$(field "$out" status)"
check "each message echoed" '["hello", "second message"]' "$(field "$out" echo)"

out="$("$client" "$ws" pair from-a from-b)"
check "two sockets at once" '["from-b", "from-a"]' "$(field "$out" echo)"

out="$("$client" "$ws" big 65537)"
check "a message over 64 KB closes with 1009" "1009" "$(field "$out" close_code)"

out="$(FLINT_RELAY_TOKEN=wrong "$client" "$ws" status)"
check "a wrong token gets 401" "401" "$(field "$out" status | cut -d' ' -f2)"
out="$(FLINT_RELAY_TOKEN= "$client" "$ws" status)"
check "no token gets 401" "401" "$(field "$out" status | cut -d' ' -f2)"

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
check "the log has the 101 and the closes" "yes" "$(grep -q ' 101 relay' "$log" && grep -q 'relay socket closed after' "$log" && echo yes || echo no)"
check "the log names the cap" "yes" "$(grep -q 'relay socket message too large' "$log" && echo yes || echo no)"
check "the log has no token and no message" "no" "$(grep -qE "$token|hello|from-a" "$log" && echo yes || echo no)"

echo "$pass passed, $fail failed"
[[ $fail -eq 0 ]]
