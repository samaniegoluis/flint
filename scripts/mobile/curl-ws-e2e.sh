#!/usr/bin/env bash
# The desktop's relay socket on Linux and Windows (mobile milestone 15, DM-045):
# scripts/mobile/curl-ws/harness.cpp over src/adapters/relaysocket/native/flint_curl_ws.hpp,
# against a flint-vault-server on loopback with a throwaway data folder: a wrong token
# (401), a machine not registered (404), no server, the upgrade, an idle wait, the
# phone's presence, a 20 KB envelope both whole, a phone leaving, a refused frame (1008).
#
#   scripts/mobile/curl-ws-e2e.sh
#
# macOS needs a libcurl with ws (Homebrew's: $FLINT_CURL_PREFIX, default `brew --prefix
# curl`); Linux and MSYS2 use the system's. Builds the server first unless
# FLINT_SERVER_BIN names it.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=/dev/null
source "$root/scripts/env.sh"
bin="${FLINT_SERVER_BIN:-$root/build/flint-vault-server}"
[[ -n "${FLINT_SERVER_BIN:-}" ]] || (cd "$root" && cfire build flint-vault-server >/dev/null)

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-curl-ws.XXXXXX")"
pid=""
cleanup() {
  local st=$?
  [[ -n "$pid" ]] && kill "$pid" 2>/dev/null || true
  rm -rf "$tmp"
  exit "$st"
}
trap cleanup EXIT

cflags=(); libs=(-lcurl); run_env=()
if [[ "$(uname -s)" == Darwin ]]; then
  prefix="${FLINT_CURL_PREFIX:-$(brew --prefix curl)}"
  cflags=(-I "$prefix/include"); libs=(-L "$prefix/lib" -lcurl)
  run_env=(DYLD_LIBRARY_PATH="$prefix/lib")
elif [[ "$(uname -s)" == MINGW* || "$(uname -s)" == MSYS* ]]; then
  libs=(-lcurl -lws2_32)
fi
c++ -std=c++20 -I "$root/src/adapters/relaysocket/native" "${cflags[@]}" \
  "$root/scripts/mobile/curl-ws/harness.cpp" "${libs[@]}" -o "$tmp/harness"

port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
token="$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')"
machine="$(python3 -I -c 'import secrets; print(secrets.token_hex(16))')"
mkdir -p "$tmp/data"
FLINT_VAULT_TOKEN="$token" FLINT_VAULT_LISTEN="127.0.0.1:$port" FLINT_VAULT_DATA="$tmp/data" \
  "$bin" serve >"$tmp/log" 2>&1 &
pid=$!
for _ in $(seq 100); do grep -q listening "$tmp/log" 2>/dev/null && break; sleep 0.1; done
grep -q listening "$tmp/log" || { echo "curl-ws-e2e: the server did not start:"; cat "$tmp/log"; exit 1; }
FLINT_RELAY_TOKEN="$token" "$root/scripts/mobile/relay-pair.sh" "http://127.0.0.1:$port" "$machine" "$tmp/pair"
env "${run_env[@]}" WS_BASE="ws://127.0.0.1:$port" WS_TOKEN="$token" WS_PHONE="$(cat "$tmp/pair/phone-token")" \
  WS_MACHINE="$machine" WS_DEVICE="$(cat "$tmp/pair/device")" "$tmp/harness"
