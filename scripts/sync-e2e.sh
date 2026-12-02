#!/usr/bin/env bash
# End-to-end run of the remote vault from the CLI (milestones 43-45): the real
# flint-vault-server on loopback and two config folders standing for two machines.
# Both connect, both go offline (the server stopped) and edit, both come back and
# end with every change; an alias taken on both is renamed; a master password
# changed on one is taken by the other; a second vault goes to the same server beside
# the first, with a label, and B downloads it by a prefix of its id (milestone 45);
# a token the server stops accepting pauses the app's sync until Sync now or a new
# token (milestone 71); the token never shows anywhere.
#
#   scripts/sync-e2e.sh
#   FLINT_SYNC_E2E_ONLY=app-loop scripts/sync-e2e.sh   # those sections and what they
#                                                     # need (milestone 89)
#   FLINT_SYNC_E2E_ONLY=__list__ scripts/sync-e2e.sh   # the section names
#
# The sections are one story (A and B, then the app as C), so most need the ones before
# them: section_needs below says which. `leaks` runs in every choice. Each section prints
# its seconds as it ends, and the run ends with all of them on one line.
#
# The server tokens go to the OS keychain (service "Flint", account
# remote-token:<vault id>) and are removed by `vault disconnect` at the end.
#
#   FLINT_SYNC_E2E_SIGN=1 FLINT_MACOS_SIGN_IDENTITY="Developer ID Application: … (TEAMID)" \
#     scripts/sync-e2e.sh                               # macOS (milestone 80)
#
# signs a copy of the app with the CLI in its Contents/Helpers by that identity and
# runs every machine's CLI and the app from it: the tokens get the access list naming both
# (D-099), so the app's part runs with nobody at the screen.
set -o pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
. "$root/scripts/check-lock.sh" && flint_check_lock  # one check run at a time (D-176)

# The sections (milestone 89), and what each needs run before it to stand alone.
. "$root/scripts/e2e-sections.sh"
section_needs() {
  case "$1" in
    refusals|connect) echo vault-a ;;
    offline) echo connect ;;
    back) echo offline ;;
    passwd) echo back ;;
    second-vault|app-loop) echo passwd ;;
    token) echo refusals passwd ;;
    disconnect) echo connect ;;
    app-connects) echo second-vault token disconnect ;;
  esac
}
SYNC_SECTIONS="vault-a refusals connect offline back passwd second-vault app-loop token disconnect app-connects leaks"
if [[ "${FLINT_SYNC_E2E_ONLY:-}" == __list__ ]]; then sections_init sync-e2e "$SYNC_SECTIONS" __list__; fi
(sections_init sync-e2e "$SYNC_SECTIONS" "${FLINT_SYNC_E2E_ONLY:-}" leaks >/dev/null) || exit 2

cd "$root"
. "$root/scripts/env.sh"
cfire build flint >/dev/null || { echo "sync-e2e: build failed" >&2; exit 1; }
cfire build flint-vault-server >/dev/null || { echo "sync-e2e: server build failed" >&2; exit 1; }
flint="$root/build/flint"
server="$root/build/flint-vault-server"

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sync-e2e.XXXXXX")"
# The app's CLI-link offer looks here, not at the machine's /usr/local/bin and home
# (read only under FLINT_GUI_E2E, as in gui-e2e): a signed copy carries a CLI in its
# Helpers, so it offers to relink the machine's `flint` to itself, and a page that
# clicked that toast relinked the real command to a temporary folder (milestone 80).
mkdir -p "$tmp/clisys" "$tmp/clihome"
export FLINT_CLI_SYSTEM_DIR="$tmp/clisys" FLINT_CLI_HOME="$tmp/clihome"
signed_app=""
if [[ "${FLINT_SYNC_E2E_SIGN:-}" == 1 ]]; then
  [[ "$(uname -s)" == Darwin ]] || { echo "sync-e2e: FLINT_SYNC_E2E_SIGN is for macOS" >&2; exit 2; }
  "$root/scripts/build-gui.sh" >/dev/null || { echo "sync-e2e: app build failed" >&2; exit 1; }
  signed_app="$tmp/signed/Flint.app"
  mkdir -p "$tmp/signed"
  cp -R build/gui/Flint.app "$signed_app"
  mkdir -p "$signed_app/Contents/Helpers"
  cp "$flint" "$signed_app/Contents/Helpers/flint"
  # Not scripts/macos/sign.sh: a development build loads Homebrew's libraries, which the
  # hardened runtime's library validation refuses (another team's signature). The access
  # list needs only the identity (identifier and Team ID), so the copy is signed plainly.
  [[ -n "${FLINT_MACOS_SIGN_IDENTITY:-}" ]] || { echo "sync-e2e: FLINT_SYNC_E2E_SIGN needs FLINT_MACOS_SIGN_IDENTITY" >&2; exit 2; }
  bundle_id="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$signed_app/Contents/Info.plist")"
  { codesign --force -s "$FLINT_MACOS_SIGN_IDENTITY" --identifier "$bundle_id.cli" "$signed_app/Contents/Helpers/flint" \
      && codesign --force -s "$FLINT_MACOS_SIGN_IDENTITY" "$signed_app"; } >"$tmp/sign.log" 2>&1 \
    || { echo "sync-e2e: signing failed" >&2; cat "$tmp/sign.log" >&2; exit 1; }
  flint="$signed_app/Contents/Helpers/flint"
  echo "sync-e2e: the app and the CLI signed by $(codesign -dv "$signed_app" 2>&1 | sed -n 's/^TeamIdentifier=//p')"
fi
export FLINT_APP=off
mkdir -p "$tmp/a" "$tmp/b" "$tmp/data" "$tmp/va" "$tmp/vb"
all_out="$tmp/all-output"
: > "$all_out"
failures=0
checks=0
port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
url="http://127.0.0.1:$port"
TOKEN="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
# The server's token after its rotation (milestone 71): the app's old one is refused.
TOKEN2="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
server_token="$TOKEN"
PW="lantern-orbit-quiet-mosaic-97"
NEW_PW="harbour-violet-engine-cobalt-42"
VA="$tmp/va/Lab.flint"
VB="$tmp/vb/Lab.flint"
server_pid=""

start_server() {
  FLINT_VAULT_TOKEN="$server_token" FLINT_VAULT_DATA="$tmp/data" FLINT_VAULT_LISTEN="127.0.0.1:$port" "$server" >>"$tmp/server.log" 2>&1 &
  server_pid=$!
  for _ in $(seq 1 50); do (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && return; sleep 0.1; done
  echo "sync-e2e: the server did not start" >&2; cat "$tmp/server.log" >&2; exit 1
}
stop_server() { [[ -n "$server_pid" ]] && { kill "$server_pid" 2>/dev/null; wait "$server_pid" 2>/dev/null; server_pid=""; }; }

app_pid=""
cleanup() {
  [[ -n "$app_pid" ]] && { kill "$app_pid" 2>/dev/null; wait "$app_pid" 2>/dev/null; }
  FLINT_CONFIG_DIR="$tmp/a" "$flint" --vault "$VA" vault disconnect >/dev/null 2>&1
  FLINT_CONFIG_DIR="$tmp/b" FLINT_KEYCHAIN_SERVICE="$(kc_service b)" "$flint" --vault "$VB" vault disconnect >/dev/null 2>&1
  stop_server
  # FLINT_E2E_KEEP=<dir> keeps the app's and the server's logs for a look.
  if [[ -n "${FLINT_E2E_KEEP:-}" ]]; then cp "$tmp/app.log" "$tmp/server.log" "$all_out" "$FLINT_E2E_KEEP/" 2>/dev/null; fi
  rm -rf "$tmp"
}
trap cleanup EXIT

# On Windows (MSYS2) the terminal is the console, which setsid does not take away: the
# command starts with none at all (DETACHED_PROCESS), through the native python.
case "$(uname -s)" in
  MINGW*|MSYS*) no_tty() { python3 -c 'import subprocess, sys; sys.exit(subprocess.call(sys.argv[1:], stdin=sys.stdin, stdout=sys.stdout, stderr=sys.stderr, creationflags=0x8))' "$@"; } ;;
  *) no_tty() { perl -e 'use POSIX qw(setsid); setsid(); exec @ARGV or die "exec: $!"' "$@"; } ;;
esac

# The app to start: the bundle on macOS, Xvfb on Linux, the desktop session on Windows
# (MSYS2: windows/desktop.sh runs this script there).
app_cmd() {
  case "$(uname -s)" in
    Darwin) app=("${signed_app:-build/gui/Flint.app}/Contents/MacOS/Flint") ;;
    MINGW*|MSYS*) app=(timeout 200 build/gui/Flint.exe) ;;
    *) app=(timeout 200 xvfb-run -a build/gui/Flint) ;;
  esac
}
# The app's config folder holds its socket, whose path must stay short (sun_path): /tmp,
# not macOS's long TMPDIR; on Windows the run's own temp folder (never C:\tmp).
case "$(uname -s)" in MINGW*|MSYS*) short_tmp="$TMPDIR" ;; *) short_tmp=/tmp ;; esac
# A path as the native app reads it, for a page script: C:/... in MSYS2 (bash's /c/...
# reaches a native program converted only as an argument, never inside a script).
case "$(uname -s)" in MINGW*|MSYS*) npath() { cygpath -m "$1"; } ;; *) npath() { printf '%s' "$1"; } ;; esac
# Windows has no POSIX modes (a file takes its folder's ACL; owner, 2026-11-18: skipped
# there, as in the suites and server-e2e).
check_0600() {
  case "$(uname -s)" in
    MINGW*|MSYS*) echo "skip  $1 (no POSIX modes on Windows)" ;;
    *) check "$1" "[[ \"\$(file_mode \"$2\")\" == \"600\" ]]" ;;
  esac
}

# Each machine's keychain service. On one Mac every "machine" shares the user's keychain,
# and macOS asks a person before one binary reads an item another saved (D-099): B
# and the app C both hold Lab, so B keeps its tokens under a service of its own, as a
# machine of its own would.
kc_service() { if [[ "$1" == b ]]; then echo "Flint e2e B"; else echo "Flint"; fi; }

# on <machine a|b> <exit code> <description> <stdin text> -- <flint args...>
on() {
  local m="$1" want="$2" desc="$3" input="$4"; shift 5
  checks=$((checks + 1))
  printf '%s' "$input" | FLINT_CONFIG_DIR="$tmp/$m" FLINT_KEYCHAIN_SERVICE="$(kc_service "$m")" no_tty "$flint" "$@" >"$tmp/out" 2>"$tmp/err"
  local got=$?
  out="$(cat "$tmp/out")"; err="$(cat "$tmp/err")"
  { echo "\$ [$m] flint $*"; echo "$out"; echo "$err"; } >> "$all_out"
  if [[ "$got" != "$want" ]]; then
    failures=$((failures + 1))
    echo "FAIL  [$m] $desc: exit $got, want $want"
    echo "      stdout: $out"
    echo "      stderr: $err"
  else
    echo "ok    [$m] $desc"
  fi
}
check() {
  checks=$((checks + 1))
  if eval "$2"; then echo "ok    $1"; else failures=$((failures + 1)); echo "FAIL  $1"; fi
}
file_mode() { if [[ "$(uname -s)" == Darwin ]]; then stat -f '%Lp' "$1"; else stat -c '%a' "$1"; fi; }
json_get() { python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(eval(sys.argv[1], {"d": d}))' "$1"; }
aliases() { printf '%s\n' "$PW" | FLINT_CONFIG_DIR="$tmp/$1" no_tty "$flint" --json --vault "$2" host list --master-stdin | python3 -c 'import json,sys; print(" ".join(sorted(h["alias"] for h in json.load(sys.stdin))))'; }

sections_init sync-e2e "$SYNC_SECTIONS" "${FLINT_SYNC_E2E_ONLY:-}" leaks
start_server

if section vault-a "a vault on machine A"; then
on a 0 "create the vault" "$PW"$'\n' -- vault create "$VA" --master-stdin
on a 0 "add a host" "$PW"$'\n' -- --vault "$VA" host add web --hostname 10.0.0.5 --master-stdin
on a 0 "status: a local vault" "$PW"$'\n' -- --json --vault "$VA" vault status
check "not connected" '[[ "$(echo "$out" | json_get "d[\"remote\"][\"connected\"]")" == "False" ]]'
fi # vault-a

if section refusals "connect refuses what may not leave the machine"; then
printf '%s\n' "password1" | FLINT_CONFIG_DIR="$tmp/a" no_tty "$flint" vault create "$tmp/va/Weak.flint" --master-stdin >/dev/null 2>&1
on a 7 "a weak master password" "password1"$'\n'"$TOKEN"$'\n' -- --vault "$tmp/va/Weak.flint" vault connect "$url" --master-stdin --token-stdin
check "it points to vault passwd" '[[ "$err" == *"flint vault passwd"* ]]'
on a 7 "plain http beyond this machine" "$PW"$'\n'"$TOKEN"$'\n' -- --vault "$VA" vault connect http://vault.example.com --master-stdin --token-stdin
on a 6 "the wrong master password" "not-the-password-at-all-17"$'\n'"$TOKEN"$'\n' -- --vault "$VA" vault connect "$url" --master-stdin --token-stdin
on a 12 "a wrong token" "$PW"$'\n'"wrong-token-wrong-token-wrong-token-1"$'\n' -- --json --vault "$VA" vault connect "$url" --master-stdin --token-stdin
check "a 401 says the token was refused, with its id, and no lockout" '[[ "$out$err" == *"refused the token"* && "$out$err" == *"remote.token_refused"* && "$out$err" != *"15 minutes"* ]]'
check "--json error says auth" '[[ "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "auth" ]]'
check "nothing remembered after a refusal" '[[ ! -f "$tmp/a/remotes.json" ]] || ! grep -q "$VA" "$tmp/a/remotes.json"'
FLINT_KEYCHAIN=off on a 9 "no keychain to keep the token" "$PW"$'\n'"$TOKEN"$'\n' -- --vault "$VA" vault connect "$url" --master-stdin --token-stdin
fi # refusals

if section connect "connect, then download on machine B"; then
on a 0 "connect uploads the vault" "$PW"$'\n'"$TOKEN"$'\n' -- --json --vault "$VA" vault connect "$url" --master-stdin --token-stdin
check "uploaded as version 1" '[[ "$(echo "$out" | json_get "d[\"result\"] + str(d[\"version\"])")" == "uploaded1" ]]'
on a 4 "connecting again is refused" "$PW"$'\n'"$TOKEN"$'\n' -- --vault "$VA" vault connect "$url" --master-stdin --token-stdin
on b 0 "download to a new file" "$PW"$'\n'"$TOKEN"$'\n' -- --json vault connect "$url" --to "$VB" --master-stdin --token-stdin
check "downloaded version 1" '[[ "$(echo "$out" | json_get "d[\"result\"] + str(d[\"version\"])")" == "downloaded1" ]]'
check_0600 "B's file is 0600" "$VB"
on b 20 "a taken path is refused" "$PW"$'\n'"$TOKEN"$'\n' -- vault connect "$url" --to "$VB" --master-stdin --token-stdin
check "B has A's host" '[[ "$(aliases b "$VB")" == "web" ]]'
on b 0 "B in step" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
check "in step, nothing uploaded" '[[ "$out" == *"in step"* ]]'
fi # connect

if section offline "both offline, both edit"; then
stop_server
on a 0 "A adds api (the sync waits)" "$PW"$'\n' -- --vault "$VA" host add api --hostname 10.0.0.7 --master-stdin
check "a warning, not a failure" '[[ "$err" == *"could not sync"* && "$err" == *"waits"* ]]'
on b 0 "B adds db" "$PW"$'\n' -- --vault "$VB" host add db --hostname 10.0.0.8 --master-stdin
on a 0 "A also adds cache" "$PW"$'\n' -- --vault "$VA" host add cache --hostname 10.0.1.1 --master-stdin
on b 0 "B also adds cache, elsewhere" "$PW"$'\n' -- --vault "$VB" host add cache --hostname 10.0.2.2 --master-stdin
on a 0 "status: changes wait" "" -- --json --vault "$VA" vault status
check "pending, with the last error" '[[ "$(echo "$out" | json_get "str(d[\"remote\"][\"pending\"]) + d[\"remote\"][\"last_error\"][:7]")" == "Truenetwork" ]]'
on b 13 "sync offline is network" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
on a 13 "a password change waits for the server" "$PW"$'\n'"$NEW_PW"$'\n' -- --vault "$VA" vault passwd --master-stdin --new-master-stdin
fi # offline

if section back "both back"; then
start_server
on a 0 "A syncs: uploads" "$PW"$'\n' -- --json --vault "$VA" vault sync --master-stdin
check "uploaded" '[[ "$(echo "$out" | json_get "d[\"result\"]")" == "uploaded" ]]'
on b 0 "B syncs: merges A's and uploads its own" "$PW"$'\n' -- --json --vault "$VB" vault sync --master-stdin
check "merged and uploaded" '[[ "$(echo "$out" | json_get "d[\"result\"] + str(d[\"uploaded\"])")" == "mergedTrue" ]]'
check "the second cache is renamed and reported" '[[ "$(echo "$out" | json_get "[n[\"change\"] for n in d[\"report\"][\"notes\"]]")" == *"renamed"* ]]'
on a 0 "A syncs: merges B's, nothing to upload" "$PW"$'\n' -- --json --vault "$VA" vault sync --master-stdin
check "merged, not uploaded" '[[ "$(echo "$out" | json_get "d[\"result\"] + str(d[\"uploaded\"])")" == "mergedFalse" ]]'
check "A has every host" '[[ "$(aliases a "$VA")" == "api cache cache-2 db web" ]]'
check "B has every host" '[[ "$(aliases b "$VB")" == "api cache cache-2 db web" ]]'
v_before="$(grep -c -E 'PUT /v1/vaults/[0-9a-f]+ 200' "$tmp/server.log")"
on a 0 "A again: in step" "$PW"$'\n' -- --vault "$VA" vault sync --master-stdin
on b 0 "B again: in step" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
check "no empty versions" '[[ "$(grep -c -E "PUT /v1/vaults/[0-9a-f]+ 200" "$tmp/server.log")" == "$v_before" ]]'
check "in-step checks download nothing (304)" '[[ "$(grep -c -E "GET /v1/vaults/[0-9a-f]+ 304" "$tmp/server.log")" -ge 2 ]]'
on a 0 "status: in step" "" -- --vault "$VA" vault status
check "status names the server, nothing waits" '[[ "$out" == *"$url"* && "$out" == *"waiting    nothing"* ]]'
fi # back

if section passwd "a master password changed on B"; then
on b 0 "B changes it, in step with the server" "$PW"$'\n'"$NEW_PW"$'\n' -- --vault "$VB" vault passwd --master-stdin --new-master-stdin
on a 0 "A edits meanwhile" "$PW"$'\n' -- --vault "$VA" host add mail --hostname 10.0.0.9 --master-stdin
check "A's sync is told the password changed" '[[ "$err" == *"changed on another machine"* ]]'
on a 6 "A's sync without the new one" "$PW"$'\n' -- --vault "$VA" vault sync --master-stdin
on a 0 "A's sync with the new one" "$PW"$'\n'"$NEW_PW"$'\n' -- --json --vault "$VA" vault sync --master-stdin --new-master-stdin
check "re-keyed, merged and uploaded" '[[ "$(echo "$out" | json_get "str(d[\"rekeyed\"]) + str(d[\"uploaded\"])")" == "TrueTrue" ]]'
on a 6 "A's old password no longer opens it" "$PW"$'\n' -- --vault "$VA" host list --master-stdin
on b 0 "B takes A's change" "$NEW_PW"$'\n' -- --vault "$VB" vault sync --master-stdin
PW="$NEW_PW"
check "both have mail" '[[ "$(aliases a "$VA")" == "$(aliases b "$VB")" && "$(aliases b "$VB")" == *mail* ]]'
fi # passwd

if section second-vault "a second vault on the same server (milestone 45)"; then
W_PW="copper-meadow-signal-tundra-58"
VAW="$tmp/va/Work.flint"
VBW="$tmp/vb/Work.flint"
waliases() { printf '%s\n' "$W_PW" | FLINT_CONFIG_DIR="$tmp/$1" no_tty "$flint" --json --vault "$2" host list --master-stdin | python3 -c 'import json,sys; print(" ".join(sorted(h["alias"] for h in json.load(sys.stdin))))'; }
on a 0 "create a second vault" "$W_PW"$'\n' -- vault create "$VAW" --master-stdin
on a 0 "add a host to it" "$W_PW"$'\n' -- --vault "$VAW" host add work-db --hostname 10.1.0.5 --master-stdin
on a 7 "a label with a control character is refused" "$W_PW"$'\n'"$TOKEN"$'\n' -- --vault "$VAW" vault connect "$url" --label $'a\tb' --master-stdin --token-stdin
on a 0 "connect it beside the first, with a label" "$W_PW"$'\n'"$TOKEN"$'\n' -- --vault "$VAW" vault connect "$url" --label "Work" --master-stdin --token-stdin
check "uploaded as its own version 1, listed as Work" '[[ "$out" == *"uploaded it (version 1)"* && "$out" == *"lists it as '"'"'Work'"'"'"* ]]'
on b 0 "the server's list, before any password" "$TOKEN"$'\n' -- --json vault connect "$url" --list --token-stdin
check "two vaults, Lab unlabelled and Work labelled" '[[ "$(echo "$out" | json_get "sorted((v[\"label\"] or \"-\") for v in d[\"vaults\"])")" == "['"'"'-'"'"', '"'"'Work'"'"']" ]]'
work_id="$(echo "$out" | json_get "[v[\"id\"] for v in d[\"vaults\"] if v[\"label\"] == \"Work\"][0]")"
lab_id="$(echo "$out" | json_get "[v[\"id\"] for v in d[\"vaults\"] if not v[\"label\"]][0]")"
on b 0 "the list as a table" "$TOKEN"$'\n' -- vault connect "$url" --list --token-stdin
check "the table has the label and the id" '[[ "$out" == *"LABEL"* && "$out" == *"$work_id"*"Work"* ]]'
on b 2 "a download without --id is refused when there are several" "$W_PW"$'\n'"$TOKEN"$'\n' -- vault connect "$url" --to "$VBW" --master-stdin --token-stdin
check "it points to --list and --id" '[[ "$err" == *"--list"* && "$err" == *"--id"* ]]'
check "nothing was written" '[[ ! -f "$VBW" ]]'
on b 3 "an id the server does not keep" "$W_PW"$'\n'"$TOKEN"$'\n' -- vault connect "$url" --to "$VBW" --id 0000ffff --master-stdin --token-stdin
on b 0 "download Work by a prefix of its id" "$W_PW"$'\n'"$TOKEN"$'\n' -- --json vault connect "$url" --to "$VBW" --id "${work_id:0:6}" --master-stdin --token-stdin
check "B has Work's host, and Lab is untouched" '[[ "$(waliases b "$VBW")" == "work-db" && "$(aliases b "$VB")" == *mail* ]]'
lab_puts="$(grep -c -E "PUT /v1/vaults/[0-9a-f]+ 200" "$tmp/server.log")"
on b 0 "B edits Work" "$W_PW"$'\n' -- --vault "$VBW" host add work-api --hostname 10.1.0.6 --master-stdin
on a 0 "A syncs Work" "$W_PW"$'\n' -- --vault "$VAW" vault sync --master-stdin
check "A's Work has B's change" '[[ "$(waliases a "$VAW")" == "work-api work-db" ]]'
on a 0 "A syncs Lab: in step" "$PW"$'\n' -- --vault "$VA" vault sync --master-stdin
check "Lab was not touched by Work's sync" '[[ "$out" == *"in step"* ]]'
check "one upload, Work's" '[[ "$(grep -c -E "PUT /v1/vaults/$work_id 200" "$tmp/server.log")" == "2" && "$(grep -c -E "PUT /v1/vaults/[0-9a-f]+ 200" "$tmp/server.log")" == "$((lab_puts + 1))" ]]'
check "the old single-vault path asks to update" '[[ "$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" "$url/v1/vault")" == "410" ]]'
check "the label is not in the server's log" '! grep -q "Work" "$tmp/server.log"'
on a 0 "A disconnects Work" "" -- --vault "$VAW" vault disconnect
on b 0 "B disconnects Work" "" -- --vault "$VBW" vault disconnect
fi # second-vault

if section app-loop "the app keeps a connected vault in step (its sync loop)"; then
# On macOS the token the CLI saved is behind a system dialog when an ad-hoc Flint.app
# reads it (D-099), so the app's part runs there only with FLINT_SYNC_E2E_APP=1 and a
# person to answer it, or with FLINT_SYNC_E2E_SIGN=1 (the access list naming both); on
# Linux always.
app_default=1
[[ "$(uname -s)" == Darwin && -z "$signed_app" ]] && app_default=0
if [[ "${FLINT_SYNC_E2E_APP:-$app_default}" == 1 ]]; then
  [[ -n "$signed_app" ]] || "$root/scripts/build-gui.sh" >/dev/null || { echo "sync-e2e: app build failed" >&2; exit 1; }
  app_cmd
  # The page unlocks A's vault, then listens until the CLI adds `stop-app`, and
  # reports every vault:sync it heard. Its socket needs a short path (sun_path).
  short="$(mktemp -d "$short_tmp/fl-sync.XXXXXX")"
  cp -R "$tmp/a/." "$short/"
  cat > "$tmp/app.js" <<JS
(async () => {
  const sleep = (ms) => new Promise((resolve) => {
    const end = performance.now() + ms;
    const ch = new MessageChannel();
    ch.port1.onmessage = () => { if (performance.now() >= end) resolve(); else ch.port2.postMessage(0); };
    ch.port2.postMessage(0);
  });
  const seen = [];
  const t0p = Date.now();
  window.runtime.EventsOn('vault:sync', (e) => {
    seen.push(e.state + (e.code ? ':' + e.code : ''));
    window.backend.e2e_log({ name: 'diag: +' + (Date.now() - t0p) + ' ms vault:sync ' + e.state + ' v' + e.version });
  });
  const patch = (alias, hostname) => ({ alias, set_alias: true, label: '', set_label: false, hostname, set_hostname: true,
    port: 22, set_port: false, user: '', set_user: false, group: '', set_group: false, tags: [], set_tags: false,
    color: '', set_color: false, notes: '', set_notes: false, jump: '', set_jump: false, credential: '', set_credential: false,
    key: '', set_key: false, password: '', set_password: false, command: '', set_command: false, keep_shell: true,
    set_keep_shell: false, sudo_password: '', set_sudo_password: false, type: '', set_type: false, domain: '', set_domain: false });
  const has = async (alias) => JSON.stringify(await window.backend.catalog({})).includes('"' + alias + '"');
  try {
    // Unlocked through the window's own unlock screen, as a person would.
    const q = (sel) => document.querySelector(sel);
    const t0 = Date.now();
    while (!q('#pw')) { if (Date.now() - t0 > 30000) throw new Error('no unlock screen'); await sleep(100); }
    await window.backend.e2e_log({ name: 'diag: +' + (Date.now() - t0p) + ' ms unlock screen: ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 160) });
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(q('#pw'), '$NEW_PW');
    q('#pw').dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(50);
    q('button[type="submit"]').click();
    for (;;) {
      try {
        await window.backend.catalog({});
        await window.backend.e2e_log({ name: 'diag: +' + (Date.now() - t0p) + ' ms unlocked' });
        break;
      } catch (e) {
        if (Date.now() - t0 > 30000) {
          await window.backend.e2e_log({ name: 'diag: +' + (Date.now() - t0p) + ' ms still locked; page: ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 300) });
          throw new Error('not unlocked: ' + e);
        }
      }
      await sleep(100);
    }
    // A change made in the app: the loop uploads it once it settles.
    await sleep(1500);
    await window.backend.host_add(patch('app-made', '10.0.3.3'));
    // Milestone 74: a workspace saved here reaches B with the vault (B's app opens it).
    await window.backend.workspace_save({ id: '', name: 'From A', layout: 'cols', cols: [1400, 600], rows: [1000], places: ['app-made', ''] });
    await window.backend.e2e_log({ name: 'diag: +' + (Date.now() - t0p) + ' ms app-made and the From A workspace added' });
    // Another machine's change: merged on the loop's own, by the 60 s interval.
    const start = Date.now();
    while (!(await has('from-b'))) {
      if (Date.now() - start > 100000) throw new Error('no from-b after 100 s; heard ' + seen.join(','));
      await sleep(250);
    }
    // The catalog shows B's host once the merge is saved, a moment before the loop's
    // vault:sync event for that sync arrives: wait for the event too.
    const merged = Date.now();
    while (!seen.includes('merged') && Date.now() - merged < 10000) await sleep(100);
    await window.backend.e2e_log({ name: 'heard ' + seen.join(',') });
    await window.backend.e2e_report({ ok: true, detail: '' });
  } catch (e) {
    await window.backend.e2e_report({ ok: false, detail: String(e && e.message || e) });
  }
  window.runtime.Quit();
})();
JS
  FLINT_SYNC_DIAG=1 FLINT_CONFIG_DIR="$short" FLINT_GUI_E2E="$tmp/app.js" "${app[@]}" >"$tmp/app.log" 2>&1 &
  app_pid=$!
  app_t0=$(date +%s)
  got_it=""
  for _ in $(seq 1 30); do
    sleep 1
    printf '%s\n' "$PW" | FLINT_CONFIG_DIR="$tmp/b" FLINT_KEYCHAIN_SERVICE="$(kc_service b)" no_tty "$flint" --vault "$VB" vault sync --master-stdin >/dev/null 2>&1
    [[ "$(aliases b "$VB")" == *app-made* ]] && { got_it=1; break; }
  done
  check "the app uploaded its change within seconds" '[[ -n "$got_it" ]]'
  echo "diag: +$(( $(date +%s) - app_t0 )) s since the app started: B adds from-b"
  on b 0 "B adds a host" "$PW"$'\n' -- --vault "$VB" host add from-b --hostname 10.0.4.4 --master-stdin
  echo "diag: +$(( $(date +%s) - app_t0 )) s: B's add returned ($(grep -c -E 'PUT /v1/vaults/[0-9a-f]+ 200' "$tmp/server.log") uploads so far)"
  wait "$app_pid"; app_pid=""
  check "the app merged B's change on its own (within the 60 s interval)" 'grep -q "^e2e: pass" "$tmp/app.log"'
  check "the app reported its syncs to the page" 'grep -q "heard .*uploaded" "$tmp/app.log" && grep -q "heard .*merged" "$tmp/app.log"'
  check "the token is not in the app's log" '! grep -q "$TOKEN" "$tmp/app.log"'
  # Milestone 74: B takes A's workspace, and B's app opens it from the rail: a tab side
  # by side at A's divider, app-made connecting, the empty place empty.
  printf '%s\n' "$PW" | FLINT_CONFIG_DIR="$tmp/b" FLINT_KEYCHAIN_SERVICE="$(kc_service b)" no_tty "$flint" --vault "$VB" vault sync --master-stdin >/dev/null 2>&1
  short_b="$(mktemp -d "$short_tmp/fl-syncb.XXXXXX")"
  cp -R "$tmp/b/." "$short_b/"
  cat > "$tmp/app-b.js" <<JS
(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const q = (sel) => document.querySelector(sel);
  const origErr = console.error.bind(console);
  console.error = (...a) => { window.backend.e2e_log({ name: 'diag: console.error ' + a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 1500) }); origErr(...a); };
  window.addEventListener('error', (e) => window.backend.e2e_log({ name: 'diag: error ' + (e.error && e.error.stack || e.message) }));
  const until = async (f, what, ms = 30000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('no ' + what); await sleep(100); } };
  try {
    if (!q('#pw')) {
      // No recent vault in B's folder: open B's vault as the Welcome screen would.
      await until(() => q('#pw') || document.body.textContent.includes('Welcome'), 'the unlock or welcome screen');
    }
    if (!q('#pw')) throw new Error('B shows no unlock screen: ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 200));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(q('#pw'), '$PW');
    q('#pw').dispatchEvent(new Event('input', { bubbles: true }));
    // Zorin, 2026-12-01: a click 50 ms after the input found Unlock still disabled, and B
    // stayed locked. Click once the page has enabled it, and wait for the screen to go.
    const unlock = await until(() => { const b = q('button[type="submit"]'); return b && !b.disabled ? b : null; }, 'an enabled Unlock button', 10000);
    unlock.click();
    await until(() => !q('#pw'), "B's vault unlocked", 30000);
    const item = await until(() => q('.rail .rail-ws[data-workspace="From A"]'), "A's workspace in B's rail").catch(async (e) => {
      // Zorin, 2026-12-01: B's rail lacked A's workspace with nothing more said; the page and the list now say why.
      const list = await window.backend.workspaces_list({}).catch((x) => 'list failed: ' + x);
      await window.backend.e2e_log({ name: 'diag: at the timeout: list ' + JSON.stringify(list) + '; rail ' + [...document.querySelectorAll('.rail .rail-ws')].map((r) => r.dataset.workspace).join(',') + '; page ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 300) });
      throw e;
    });
    const tabsState = () => [...document.querySelectorAll('.tab')].map((t) => (t.classList.contains('on') ? '*' : '') + (t.dataset.tabWorkspaceName || t.textContent.slice(0, 30))).join(' | ');
    await window.backend.e2e_log({ name: 'diag: before the click: tabs ' + tabsState() + '; list ' + JSON.stringify(await window.backend.workspaces_list({})) });
    item.click();
    await sleep(500);
    await window.backend.e2e_log({ name: 'diag: 500 ms after the click: tabs ' + tabsState() + '; page ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 300) });
    await until(() => q('.tab.on')?.dataset.tabWorkspaceName === 'From A', 'the From A tab', 10000).catch(async (e) => { await window.backend.e2e_log({ name: 'diag: at the timeout: tabs ' + tabsState() }); throw e; });
    const panes = [...document.querySelectorAll('.pane > div:not([style*="none"]) .spane')];
    const cols = document.querySelector('.pane > div:not([style*="none"]) .splits')?.style.gridTemplateColumns ?? '';
    await window.backend.e2e_log({ name: 'diag: B opened From A: ' + panes.map((p) => p.dataset.status).join(',') + ' cols ' + cols });
    if (panes.length !== 2 || panes[1].dataset.status !== 'empty' || panes[0].dataset.status === 'empty' || !cols.includes('1.4fr') || !cols.includes('0.6fr')) throw new Error('From A did not open as saved');
    await window.backend.e2e_report({ ok: true, detail: '' });
  } catch (e) {
    await window.backend.e2e_report({ ok: false, detail: String(e && e.message || e) });
  }
  window.runtime.Quit();
})();
JS
  FLINT_CONFIG_DIR="$short_b" FLINT_KEYCHAIN_SERVICE="$(kc_service b)" FLINT_GUI_E2E="$tmp/app-b.js" "${app[@]}" >"$tmp/app-b.log" 2>&1
  check "B's app opens the workspace A's app saved (milestone 74)" 'grep -q "^e2e: pass" "$tmp/app-b.log"'
  grep -q "^e2e: pass" "$tmp/app-b.log" || { echo "---- app B log"; grep -v '^\s*$' "$tmp/app-b.log" | tail -20; }
  rm -rf "$short_b"
  grep -q "^e2e: pass" "$tmp/app.log" || { echo "---- app log"; grep -v '^\s*$' "$tmp/app.log" | grep -v 'diag: sync tick' | tail -30; echo "---- loop ticks (first 6, last 6)"; grep 'diag: sync tick' "$tmp/app.log" | head -6; grep 'diag: sync tick' "$tmp/app.log" | tail -6; grep -c 'diag: sync tick' "$tmp/app.log"; echo "---- server log"; tail -15 "$tmp/server.log"; }
  cp "$short/remotes.json" "$tmp/a/remotes.json"
  rm -rf "$short"
else
  echo "skip  the app's part (macOS: FLINT_SYNC_E2E_SIGN=1 with a Developer ID, or FLINT_SYNC_E2E_APP=1 with someone to answer the keychain dialog, D-099)"
fi
fi # app-loop

if section token "replace the token"; then
on b 12 "a token the server refuses" "wrong-token-wrong-token-wrong-token-2"$'\n' -- --vault "$VB" vault token --token-stdin
on b 0 "B still syncs with the old one" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
on b 0 "a token the server takes" "$TOKEN"$'\n' -- --json --vault "$VB" vault token --token-stdin
check "--json names the server, not the token" '[[ "$(echo "$out" | json_get "d[\"url\"]")" == "$url" ]] && [[ "$out" != *"$TOKEN"* ]]'
on b 0 "B syncs with the new one" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
on a 3 "a vault not connected has no token to replace" "$TOKEN"$'\n' -- --vault "$tmp/va/Weak.flint" vault token --token-stdin
fi # token

if section disconnect "disconnect"; then
on b 0 "disconnect" "" -- --json --vault "$VB" vault disconnect
on b 3 "a disconnected vault does not sync" "$PW"$'\n' -- --vault "$VB" vault sync --master-stdin
on b 0 "status: local again" "" -- --vault "$VB" vault status
check "remote none" '[[ "$out" == *"remote"*"none (a local vault"* ]]'
check "the file stays" '[[ -f "$VB" ]]'
fi # disconnect

if section app-connects "the app connects on its own (milestone 44: Welcome, Settings, the status bar)"; then
# A third machine, C, with an empty config folder: the app downloads the vault through
# Connect to a remote vault, syncs B's change from the status bar; the server's token is
# rotated, so the app's loop is refused once and then pauses (milestone 71): no other
# request while focus hints and the back-off would have synced, one more on Sync now,
# and the new token resumes it at once. Then it disconnects and connects again from
# Settings, driving the page as a person would.
# The token is saved by the app itself, so macOS asks nothing (D-099): it runs on both.
on a 0 "A disconnects, so the app's keychain item is its own" "" -- --vault "$VA" vault disconnect
on b 0 "B connects again" "$PW"$'\n'"$TOKEN"$'\n' -- --vault "$VB" vault connect "$url" --master-stdin --token-stdin
[[ -n "$signed_app" ]] || "$root/scripts/build-gui.sh" >/dev/null || { echo "sync-e2e: app build failed" >&2; exit 1; }
app_cmd
short_c="$(mktemp -d "$short_tmp/fl-sync.XXXXXX")"
VC="$tmp/vc/Lab.flint"
mkdir -p "$tmp/vc"
cat > "$tmp/app-c.js" <<JS
(async () => {
  const sleep = (ms) => new Promise((resolve) => {
    const end = performance.now() + ms;
    const ch = new MessageChannel();
    ch.port1.onmessage = () => { if (performance.now() >= end) resolve(); else ch.port2.postMessage(0); };
    ch.port2.postMessage(0);
  });
  const log = (name) => window.backend.e2e_log({ name });
  const q = (sel) => document.querySelector(sel);
  const waitFor = async (fn, what, ms = 20000) => {
    const t0 = Date.now();
    for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('timed out: ' + what); await sleep(100); }
  };
  const type = (sel, value) => {
    const el = q(sel); if (!el) throw new Error('no ' + sel);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const click = (sel) => { const el = q(sel); if (!el) throw new Error('no ' + sel); el.click(); };
  const byText = (root, text) => [...(root || document).querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text));
  const submit = async (form) => { await sleep(50); const b = q(form + ' button[type="submit"]'); await waitFor(() => !b.disabled, 'submit enabled in ' + form); b.click(); };
  const has = async (alias) => JSON.stringify(await window.backend.catalog({})).includes('"' + alias + '"');
  try {
    await waitFor(() => q('[data-connect-remote]'), 'Welcome');
    click('[data-connect-remote]');
    await waitFor(() => q('#sa'), 'Connect to a remote vault');
    type('#sa', 'http://vault.example.com'); type('#st', '$TOKEN');
    await submit('form[aria-label="Connect to a remote vault"]');
    await waitFor(() => q('#sa-e') && q('#sa-e').textContent.includes('https'), 'plain http refused under the address');
    type('#sa', '$url'); type('#st', 'wrong-token-wrong-token-wrong-token-3');
    await submit('form[aria-label="Connect to a remote vault"]');
    await waitFor(() => q('#st-e'), 'a wrong token refused under the token');
    type('#st', '$TOKEN');
    await submit('form[aria-label="Connect to a remote vault"]');
    await waitFor(() => q('[data-connect-step="vault"]'), 'the vault found');
    // The server keeps Lab and Work (milestone 45): a list to choose from, Work by its label.
    await waitFor(() => q('[data-server-vaults="2"]'), 'the list of the two vaults');
    if (!q('[data-server-vault="$work_id"]').textContent.includes('Work')) throw new Error('Work is not shown by its label');
    if (!q('[data-server-vault="$lab_id"]').textContent.includes('No label')) throw new Error('Lab is not shown as unlabelled');
    type('#vp', 'not-the-password-at-all-17'); type('input[aria-label="Local copy path"]', '$(npath "$VC")');
    await sleep(100);
    if (!q('form[aria-label="Connect to a remote vault"] button[type="submit"]').disabled) throw new Error('Download is enabled before a vault is chosen');
    q('[data-server-vault="$lab_id"] input').click();
    await log('chose Lab from the list of two');
    await submit('form[aria-label="Connect to a remote vault"]');
    await waitFor(() => document.body.textContent.includes('does not open with that master password'), 'a wrong master password refused');
    type('#vp', '$PW');
    await submit('form[aria-label="Connect to a remote vault"]');
    await waitFor(() => q('.statusbar'), 'the main window', 60000);
    if (!(await has('mail'))) throw new Error('the downloaded vault lacks mail');
    await waitFor(() => q('[data-sync-item]'), 'the sync item in the status bar');
    await log('downloaded; status bar says ' + q('[data-sync-item]').dataset.syncItem);
    // Another machine's change, synced from the status bar's popover.
    await window.backend.e2e_log({ name: 'ready-for-b' });
    const t0 = Date.now();
    while (!(await has('to-c'))) {
      if (Date.now() - t0 > 60000) throw new Error('no to-c after 60 s');
      if (q('[data-sync-item="in_step"]')) {
        if (!q('[data-pop-sync-now]')) click('[data-sync-item]');
        const b = await waitFor(() => q('[data-pop-sync-now]:not([disabled])'), 'the popover');
        b.click();
      }
      await sleep(1000);
    }
    // The merge's own toast: another one may be up beside it (a copy that carries a CLI
    // offers the flint command, milestone 80), and its button must never be pressed.
    const mergeToast = () => [...document.querySelectorAll('[data-toast]')].find((t) => t.textContent.includes('Changes from another machine') && t.querySelector('[data-toast-action]'));
    await waitFor(mergeToast, 'the merge toast');
    mergeToast().querySelector('[data-toast-action]').click();
    try {
      await waitFor(() => q('[data-merge-details]') && q('[data-merge-details]').textContent.includes('to-c'), 'the merge details');
    } catch (e) {
      await log('diag: merge details: ' + (q('[data-merge-details]') ? q('[data-merge-details]').textContent.replace(/\s+/g, ' ').slice(0, 300) : 'none'));
      throw e;
    }
    await log('merge details: ' + q('[data-merge-details]').textContent.replace(/\s+/g, ' ').slice(0, 120));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(300);
    if (q('[data-merge-details]')) byText(q('.modal'), 'Close').click();
    // The server's token is rotated (the script restarts it with TOKEN2): the loop's
    // next sync is refused, and the vault pauses (milestone 71).
    await log('ready-for-rotate');
    await sleep(1500);
    {
      const t1 = Date.now();
      while (!q('[data-sync-item="refused"]')) {
        if (Date.now() - t1 > 90000) throw new Error('not refused after 90 s: ' + (q('[data-sync-item]') || {}).dataset?.syncItem);
        await window.backend.vault_sync_hint({ reason: 'focus' });
        await sleep(1000);
      }
    }
    await log('refused');
    // 40 s of focus hints (each would sync after 15 s) and the first back-off (30 s).
    {
      const t2 = Date.now();
      while (Date.now() - t2 < 40000) {
        await window.backend.vault_sync_hint({ reason: 'focus' });
        await sleep(1000);
      }
    }
    if (!q('[data-sync-item="refused"]')) throw new Error('the pause did not hold: ' + q('[data-sync-item]').dataset.syncItem);
    await log('paused-done');
    // The script counts the server's refusals now; only the paused loop could add one.
    await sleep(3000);
    click('[data-sync-item="refused"]');
    await waitFor(() => q('[data-pop-sync-error]') && q('[data-pop-sync-error]').textContent.includes('refused the token'), 'the server\'s words in the popover');
    if (q('[data-pop-sync-error]').textContent.includes('15 minutes')) throw new Error('a 401 still reads as a lockout');
    click('[data-pop-sync-now]');
    await sleep(300);
    await waitFor(() => q('[data-pop-sync-now]:not([disabled])'), 'Sync now done');
    if (!q('[data-sync-item="refused"]')) throw new Error('Sync now with the old token did not stay refused');
    await log('sync-now-refused');
    click('[data-pop-replace-token]');
    await waitFor(() => q('#rtk'), 'Replace token from the popover');
    type('#rtk', 'wrong-token-wrong-token-wrong-token-4');
    await submit('form[aria-label="Replace token"]');
    await waitFor(() => q('#rtk-e'), 'a refused token kept the old one');
    type('#rtk', '$TOKEN2');
    await submit('form[aria-label="Replace token"]');
    await waitFor(() => !q('#rtk'), 'token replaced');
    // In step, or Merged while to-c's merge is under a minute old: no longer refused.
    await waitFor(() => q('[data-sync-item="in_step"], [data-sync-item="merged"]'), 'synced with the new token, without Sync now', 15000);
    await log('resumed');
    // Settings → Vault → Server.
    click('[data-item="settings"]');
    await waitFor(() => byText(document, 'Vault'), 'Settings');
    byText(document, 'Vault').click();
    await waitFor(() => q('[data-server="on"]'), 'Server, connected');
    click('[data-disconnect-server]');
    await waitFor(() => byText(q('.modal'), 'Disconnect'), 'the disconnect confirm');
    byText(q('.modal'), 'Disconnect').click();
    await waitFor(() => q('[data-server="off"]'), 'Server, not connected');
    if (q('[data-sync-item]')) throw new Error('the status bar still shows a sync item');
    click('[data-connect-server]');
    await waitFor(() => q('#csa'), 'Connect to a server');
    type('#csa', '$url'); type('#cst', '$TOKEN2'); type('#csl', 'Lab at home'); type('#cmp', '$PW');
    await submit('form[aria-label="Connect to a server"]');
    await waitFor(() => q('[data-connect-outcome]'), 'connected again', 30000);
    await log('connect outcome: ' + q('[data-connect-outcome]').dataset.connectOutcome);
    // Leave no keychain item behind.
    await window.backend.vault_remote_disconnect({});
    await window.backend.e2e_report({ ok: true, detail: '' });
  } catch (e) {
    const m = q('.modal');
    if (m) await log('diag: open modal: ' + m.textContent.replace(/\s+/g, ' ').slice(0, 300));
    const si = q('[data-sync-item]');
    await log('diag: sync item: ' + (si ? si.dataset.syncItem + ' (' + si.title + ')' : 'none'));
    await log('diag: remote status: ' + JSON.stringify(await window.backend.vault_remote_status({ path: '$(npath "$VC")' }).catch((x) => String(x))));
    await log('diag: page: ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 400));
    await window.backend.e2e_report({ ok: false, detail: String(e && e.message || e) });
  }
  window.runtime.Quit();
})();
JS
FLINT_CONFIG_DIR="$short_c" FLINT_GUI_E2E="$tmp/app-c.js" "${app[@]}" >"$tmp/app-c.log" 2>&1 &
app_pid=$!
for _ in $(seq 1 90); do grep -q "ready-for-b" "$tmp/app-c.log" && break; sleep 1; done
on b 0 "B adds a host for C" "$PW"$'\n' -- --vault "$VB" host add to-c --hostname 10.0.5.5 --master-stdin
# The token's rotation (milestone 71): the server comes back with TOKEN2.
for _ in $(seq 1 120); do grep -q "ready-for-rotate" "$tmp/app-c.log" && break; kill -0 "$app_pid" 2>/dev/null || break; sleep 1; done
stop_server
server_token="$TOKEN2"
start_server
# 401s since the restart (the server's log after its last "listening" line).
refusals() { awk '/listening on/ { n = 0 } / 401 / { n++ } END { print n + 0 }' "$tmp/server.log"; }
for _ in $(seq 1 750); do grep -q "paused-done" "$tmp/app-c.log" && break; kill -0 "$app_pid" 2>/dev/null || break; sleep 0.2; done
paused_401s="$(refusals)"
wait "$app_pid"; app_pid=""
# After the restart: the loop's one, Sync now's one, and the wrong token typed into
# Replace token; nothing after the new token.
all_401s="$(refusals)"
check "a refused token made one request, then none for 40 s of focus and back-off" '[[ "$paused_401s" == 1 ]]'
check "Sync now made one more, and nothing was refused after the new token" '[[ "$all_401s" == 3 ]]'
check "the new token resumed the loop at once" 'grep -q "resumed" "$tmp/app-c.log"'
check "the app's log says the vault paused" 'grep -q "paused until Sync now" "$tmp/app-c.log"' 
check "the app downloaded, synced, paused on a refused token, replaced it, disconnected and connected again" 'grep -q "^e2e: pass" "$tmp/app-c.log"'
check "it reconnected by merging with the server's copy" 'grep -q "connect outcome: merged" "$tmp/app-c.log"'
check "it chose Lab from the server's list of two" 'grep -q "chose Lab from the list of two" "$tmp/app-c.log"'
check "the label it gave is in the server's list" '[[ "$(printf "%s\n" "$TOKEN2" | FLINT_CONFIG_DIR="$tmp/b" no_tty "$flint" --json vault connect "$url" --list --token-stdin | json_get "[v[\"label\"] for v in d[\"vaults\"] if v[\"id\"] == \"$lab_id\"][0]")" == "Lab at home" ]]'
check "the token is not in the app's log" '! grep -q -e "$TOKEN" -e "$TOKEN2" "$tmp/app-c.log"'
check_0600 "C's file is 0600" "$VC"
grep -q "^e2e: pass" "$tmp/app-c.log" || { echo "---- app log"; grep -v '^\s*$' "$tmp/app-c.log" | tail -30; echo "---- server log"; tail -15 "$tmp/server.log"; }
rm -rf "$short_c"
on b 0 "B disconnects again" "" -- --vault "$VB" vault disconnect
fi # app-connects

if section leaks "the token never shows"; then
check "not in any output" '! grep -q -e "$TOKEN" -e "$TOKEN2" "$all_out"'
check "not in either config folder" '! grep -rq -e "$TOKEN" -e "$TOKEN2" "$tmp/a" "$tmp/b"'
check "not in the server log" '! grep -q -e "$TOKEN" -e "$TOKEN2" "$tmp/server.log"'
# Fixed strings (milestone 89): as a pattern, `10.0.0` also matches random hex or a time
# in remotes.json; it failed once with A still connected, and a failure prints the match.
leak="$(grep -oF -e web -e 10.0.0. "$tmp/a/remotes.json" 2>/dev/null | head -3 | tr '\n' ' ')"
check "no host name in remotes.json" '[[ -z "$leak" ]]'
[[ -z "$leak" ]] || { echo "      matched: $leak"; grep -oE ".{0,40}(web|10\.0\.0\.).{0,20}" "$tmp/a/remotes.json"; }
fi # leaks

sections_end
echo
echo "sync-e2e: $((checks - failures)) passed, $failures failed"
[[ "$failures" == 0 ]]
