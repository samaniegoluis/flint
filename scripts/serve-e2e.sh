#!/usr/bin/env bash
# End-to-end run of the CLI as a client of the running app (milestones 11a and 11b,
# D-038, D-041, D-042).
#
#   scripts/serve-e2e.sh
#
# The app runs headless (scripts/serve-e2e.js) and unlocks a vault through its real
# unlock screen. Then `flint`, with no keychain (FLINT_KEYCHAIN=off), no master
# password and no terminal, works on that vault through the app's socket. Checks:
# the socket is owner-only; served output and exit codes match the CLI's own,
# byte for byte; relative paths resolve in the caller's folder; `exec`, `connect`
# and `host test` run in the app against the throwaway sshd of scripts/test.sh, with
# prompts, a PTY and resizes relayed; several clients at once; another vault is
# refused; `vault lock` locks the window and a locked vault makes the window ask,
# naming the command; with Flint closed, `flint` starts it on its unlock screen;
# no secret value leaves the app; the window shows the CLI's changes; and the
# socket file is gone once the app quits.
#
# Linux: the real GTK window opens under xvfb-run.
set -o pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -z "${FLINT_TEST_SSH_PORT:-}" ]]; then
  FLINT_TEST_CMD="$root/scripts/serve-e2e.sh" exec "$root/scripts/test.sh"
fi
cd "$root"
# Windows (MSYS2): Flint takes a console with a window for a terminal, and setsid cannot
# take it away. The whole run starts again once in a console with no window
# (CREATE_NO_WINDOW), so every `flint` below has no terminal and is called directly:
# a wrapper per command would stay as its parent (Windows has no exec) and be a new
# caller each time, which no grant covers.
case "$(uname -s)" in
  MINGW*|MSYS*)
    if [[ -z "${FLINT_E2E_NO_WINDOW:-}" ]]; then
      FLINT_E2E_NO_WINDOW=1 exec python3 -I -c 'import subprocess, sys; sys.exit(subprocess.call(sys.argv[1:], stdin=subprocess.DEVNULL, stdout=sys.stdout, stderr=sys.stderr, creationflags=0x08000000))' \
        "$(cygpath -m /usr/bin/bash.exe)" "$(cygpath -m "$root/scripts/serve-e2e.sh")" "$@"
    fi ;;
esac
. "$root/scripts/env.sh"
cfire build >/dev/null || { echo "serve-e2e: build failed" >&2; exit 1; }
"$root/scripts/build-gui.sh" >/dev/null || { echo "serve-e2e: app build failed" >&2; exit 1; }
flint="$root/build/flint"
case "$(uname -s)" in
  Darwin) app=(build/gui/Flint.app/Contents/MacOS/Flint); win=0 ;;
  # Windows (MSYS2): the real WebView2 window in the desktop session (windows/desktop.sh).
  MINGW*|MSYS*) app=(timeout 600 build/gui/Flint.exe); win=1 ;;
  *) app=(timeout 200 xvfb-run -a build/gui/Flint); win=0 ;;
esac

# A short folder: the socket path must fit in sun_path (104 bytes on macOS). On Windows
# the run's own temp folder (never C:\tmp).
if [[ $win == 1 ]]; then tmp="$(mktemp -d "$TMPDIR/fl-serve.XXXXXX")"; else tmp="$(mktemp -d /tmp/fl-serve.XXXXXX)"; fi
export FLINT_CONFIG_DIR="$tmp/cfg"
export FLINT_KEYCHAIN=off
# Only the launch check below lets `flint` start the app (D-042).
export FLINT_APP=off
# Caller approval (milestone 12): the page approves with the master password, and a
# request nobody answers is refused after 8 s instead of two minutes.
export FLINT_PRESENCE=password
export FLINT_APPROVAL_WAIT_MS=8000
app_pid=""
cleanup() {
  if [[ -n "$app_pid" ]]; then kill "$app_pid" 2>/dev/null; wait "$app_pid" 2>/dev/null; fi
  if [[ -n "${ntfy_pid:-}" ]]; then kill "$ntfy_pid" 2>/dev/null; wait "$ntfy_pid" 2>/dev/null; fi
  # FLINT_E2E_KEEP=<dir> keeps the app's log and the commands' output for a look.
  if [[ -n "${FLINT_E2E_KEEP:-}" ]]; then cp "$tmp/app.log" "$all_out" "$FLINT_E2E_KEEP/" 2>/dev/null; fi
  rm -rf "$tmp"
}
trap cleanup EXIT

MASTER="serve-e2e-master-password"
HOST_PW="served-host-pw-marker"
CRED_PW="served-cred-pw-marker"
vault="$tmp/served.flint"
other="$tmp/other.flint"
all_out="$tmp/all-output"
: > "$all_out"
failures=0
checks=0

# No terminal for `flint`: setsid, then exec, so the caller's chain is the one of this
# script. On Windows the whole run already has a console with no window (above).
case "$(uname -s)" in
  MINGW*|MSYS*) no_tty() { "$@"; } ;;
  *) no_tty() { perl -e 'use POSIX qw(setsid); setsid(); exec @ARGV or die "exec: $!"' "$@"; } ;;
esac

# expect <exit code> <description> <stdin text> -- <flint args...>  ($out, $err)
expect() {
  local want="$1" desc="$2" input="$3"; shift 4
  checks=$((checks + 1))
  printf '%s' "$input" | no_tty "$flint" "$@" >"$tmp/out" 2>"$tmp/err"
  local got=$?
  out="$(cat "$tmp/out")"; err="$(cat "$tmp/err")"
  { echo "\$ flint $*"; echo "$out"; echo "$err"; } >> "$all_out"
  if [[ "$got" != "$want" ]]; then
    failures=$((failures + 1))
    echo "FAIL  $desc: exit $got, want $want"
    echo "      stdout: $out"
    echo "      stderr: $err"
  else
    echo "ok    $desc"
  fi
}
check() {
  checks=$((checks + 1))
  if eval "$2"; then echo "ok    $1"; else failures=$((failures + 1)); echo "FAIL  $1"; fi
}
json_get() { python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(eval(sys.argv[1], {"d": d}))' "$1"; }
file_mode() { if [[ "$(uname -s)" == Darwin ]]; then stat -f '%Lp' "$1"; else stat -c '%a' "$1"; fi; }
# The app's socket is there. On Windows an AF_UNIX socket's file is a reparse point
# MSYS2 does not see as a socket (-S), so there it is only "exists".
sock_up() { if [[ $win == 1 ]]; then [[ -e "$1" ]]; else [[ -S "$1" ]]; fi; }
# Windows has no POSIX modes (a file takes its folder's ACL; owner, 2026-11-18: skipped
# there, as in the suites, server-e2e and sync-e2e).
check_modes() { if [[ $win == 1 ]]; then echo "skip  $1 (no POSIX modes on Windows)"; else check "$@"; fi; }

# The same command run by the CLI on its own: a config folder with the same recent
# list and no socket, and the master password on stdin.
local_run() {  # <stdin after the master line> -- <args...>
  local input="$1"; shift 2
  mkdir -p "$tmp/cfg-local"
  cp "$FLINT_CONFIG_DIR/vaults.json" "$tmp/cfg-local/vaults.json"
  printf '%s' "$MASTER"$'\n'"$input" | FLINT_CONFIG_DIR="$tmp/cfg-local" no_tty "$flint" --master-stdin "$@" >"$tmp/lout" 2>"$tmp/lerr"
  lstatus=$?
  lout="$(cat "$tmp/lout")"; lerr="$(cat "$tmp/lerr")"
}

echo "== set up, with the CLI on its own"
expect 0 "create the vault" "$MASTER"$'\n' -- vault create "$vault" --name "Served" --master-stdin
expect 0 "add a host before the app starts" "$MASTER"$'\n' -- host add local-web --hostname 10.0.0.5 --user deploy --master-stdin
expect 0 "create another vault" "$MASTER"$'\n' -- vault create "$other" --name "Other" --master-stdin
expect 0 "make the first vault current again" "" -- vault use "$vault"
expect 5 "without the app, no master password and no terminal: locked" "" -- host list
check "it says Flint could not be started" '[[ "$err" == *"could not be started"* ]]'
P="$FLINT_TEST_SSH_PORT"
expect 0 "add the test key" "$MASTER"$'\n' -- key add tkey --file "$FLINT_TEST_SSH_KEY" --master-stdin
expect 0 "add an SSH host" "$MASTER"$'\n' -- host add local --hostname 127.0.0.1 --port "$P" --user "$USER" --key tkey --master-stdin
expect 0 "add a host behind it" "$MASTER"$'\n' -- host add tty --hostname localhost --port "$P" --user "$USER" --key tkey --jump local --master-stdin

echo "== a first launch, on a config folder that does not exist yet"
cat > "$tmp/idle.js" <<'JS'
(async () => {
  const end = performance.now() + 4000;
  await new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => { if (performance.now() >= end) resolve(); else ch.port2.postMessage(0); };
    ch.port2.postMessage(0);
  });
  await window.backend.e2e_report({ ok: true, detail: '' });
  window.runtime.Quit();
})();
JS
FLINT_CONFIG_DIR="$tmp/fresh" FLINT_GUI_E2E="$tmp/idle.js" "${app[@]}" >"$tmp/fresh.log" 2>&1 &
fresh_pid=$!
for _ in $(seq 1 100); do sock_up "$tmp/fresh/flint.sock" && break; sleep 0.1; done
check "the app creates the config folder and serves on a first launch" 'sock_up "$tmp/fresh/flint.sock"'
wait "$fresh_pid"

# Milestone 63: a stand-in ntfy server on loopback. It answers every POST and keeps
# each one as a JSON line (path, title, priority, body) in $tmp/ntfy.log.
python3 -I - "$tmp/ntfy.log" "$tmp/ntfy.port" <<'PY' &
import http.server, json, sys
log, portfile = sys.argv[1], sys.argv[2]
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        n = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(n).decode("utf-8", "replace")
        with open(log, "a", encoding="utf-8") as f:
            f.write(json.dumps({"path": self.path, "title": self.headers.get("Title", ""), "priority": self.headers.get("Priority", ""), "body": body}) + "\n")
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(b'{"id":"stub"}')
    def log_message(self, *a): pass
s = http.server.HTTPServer(("127.0.0.1", 0), H)
open(portfile, "w").write(str(s.server_port))
s.serve_forever()
PY
ntfy_pid=$!
: > "$tmp/ntfy.log"
for _ in $(seq 1 50); do [[ -s "$tmp/ntfy.port" ]] && break; sleep 0.1; done
ntfy_url="http://127.0.0.1:$(cat "$tmp/ntfy.port")"
ntfy_count() { grep -c "$1" "$tmp/ntfy.log"; }

echo "== the app"
E2E_MASTER="$MASTER" E2E_NTFY="$ntfy_url" E2E_TMP="$(if [[ $win == 1 ]]; then cygpath -m "$tmp"; else printf '%s' "$tmp"; fi)" python3 -I - "$root/scripts/serve-e2e.js" "$tmp/serve-e2e.js" <<'PY'
import os, sys
src = open(sys.argv[1], encoding="utf-8").read().replace("@@MASTER@@", os.environ["E2E_MASTER"]).replace("@@TMP@@", os.environ["E2E_TMP"]).replace("@@NTFY@@", os.environ["E2E_NTFY"])
open(sys.argv[2], "w", encoding="utf-8").write(src)
PY
FLINT_GUI_E2E="$tmp/serve-e2e.js" "${app[@]}" >"$tmp/app.log" 2>&1 &
app_pid=$!
sock="$FLINT_CONFIG_DIR/flint.sock"
for _ in $(seq 1 300); do
  printf '' | no_tty "$flint" host list >/dev/null 2>&1 && break
  sleep 0.1
done
check "the app serves the socket" 'sock_up "$sock"'
check_modes "the socket is owner-only (0600)" '[[ "$(file_mode "$sock")" == "600" ]]'
check "the first command, which asked for the unlock, was allowed with it" 'grep -q "allowed flint, started by .* at unlock" "$tmp/app.log"'

echo "== commands served by the app: no keychain, no master password, no terminal"
expect 0 "host list" "" -- host list
check "it lists the host" '[[ "$out" == *local-web* ]]'
expect 0 "group add" "" -- group add homelab/web
expect 0 "host add with a password on stdin" "$HOST_PW"$'\n' -- --json host add served-web --hostname 10.0.0.6 --user root --group homelab/web --password-stdin
check "the reply says it has a password, not which" '[[ "$(echo "$out" | json_get "d[\"has_password\"]")" == "True" ]]'
expect 0 "host edit" "" -- host edit served-web --port 2201 --tag prod
expect 0 "cred add with a password on stdin" "$CRED_PW"$'\n' -- cred add ops --user ops --password-stdin
mkdir -p "$tmp/work/keys"
ssh-keygen -q -t ed25519 -N '' -C served-e2e -f "$tmp/work/keys/id_served"
(cd "$tmp/work" && printf '' | no_tty "$flint" --json key add served-key --file keys/id_served >"$tmp/out" 2>"$tmp/err")
kstatus=$?
out="$(cat "$tmp/out")"; err="$(cat "$tmp/err")"; { echo "$out"; echo "$err"; } >> "$all_out"
check "key add --file reads a path relative to the caller's folder" '[[ $kstatus == 0 && "$(echo "$out" | json_get "d[\"name\"]")" == "served-key" ]]'
expect 0 "vault status" "" -- --json vault status
check "status counts come from the app's vault" '[[ "$(echo "$out" | json_get "d[\"hosts\"]")" == "4" && "$(echo "$out" | json_get "d[\"keys\"]")" == "2" ]]'
expect 3 "a missing host is not_found, as in the CLI" "" -- --json host show nope
check "the error is JSON on stderr" '[[ "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "not_found" ]]'
expect 2 "a usage error keeps its exit code" "" -- host add
expect 4 "a conflict keeps its exit code" "" -- group add homelab/web

echo "== the same output as the CLI on its own"
for cmd in "host list" "--json host list" "host show served-web" "--json host show served-web" "group list" "--json cred list" "key show served-key" "--json known-host list" "--json host show nope" "host rm nope"; do
  # shellcheck disable=SC2086
  expect_status=0
  printf '' | no_tty "$flint" $cmd >"$tmp/sout" 2>"$tmp/serr"; sstatus=$?
  # shellcheck disable=SC2086
  local_run "" -- $cmd
  checks=$((checks + 1))
  if [[ "$sstatus" == "$lstatus" ]] && cmp -s "$tmp/sout" "$tmp/lout" && cmp -s "$tmp/serr" "$tmp/lerr"; then
    echo "ok    same stdout, stderr and exit: flint $cmd"
  else
    failures=$((failures + 1))
    echo "FAIL  served and local differ: flint $cmd (exit $sstatus vs $lstatus)"
    diff "$tmp/sout" "$tmp/lout" | head -5
    diff "$tmp/serr" "$tmp/lerr" | head -5
  fi
done

echo "== sessions run in the app: exec, host test, connect (D-042)"
expect 11 "an unknown host key with nobody to ask fails with host_key" "" -- --json exec local -- echo hi
check "the host_key error is JSON with the fingerprint" '[[ "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "host_key" && "$err" == *"SHA256:"* ]]'
expect 0 "exec with --accept-new-host-key" "" -- exec local --accept-new-host-key -- echo served-exec-ok
check "exec streams stdout" '[[ "$out" == "served-exec-ok" ]]'
expect 3 "exec exits with the remote status" "" -- exec local -- 'echo to-err >&2; exit 3'
check "and streams stderr" '[[ "$err" == "to-err" ]]'
expect 4 "exec --json captures both streams and the status" "" -- --json exec local -- 'echo out-line; echo err-line >&2; exit 4'
check "exec --json stdout, stderr and exit_code" '[[ "$(echo "$out" | json_get "d[\"stdout\"].strip() + \"/\" + d[\"stderr\"].strip() + \"/\" + str(d[\"exit_code\"])")" == "out-line/err-line/4" ]]'
expect 255 "a signal exits 255" "" -- exec local -- 'kill -TERM $$'
expect 14 "exec past --exec-timeout fails with timeout" "" -- exec local --exec-timeout 1 -- sleep 5
expect 3 "exec on a missing host is not_found" "" -- exec nope -- id
expect 0 "host test" "" -- host test local
check "host test says it logged in" '[[ "$out" == *"logged in"* ]]'
for cmd in "exec local -- echo same" "exec local -- exit 7" "--json exec nope -- id" "host test nope"; do
  # shellcheck disable=SC2086
  printf '' | no_tty "$flint" $cmd >"$tmp/sout" 2>"$tmp/serr"; sstatus=$?
  # shellcheck disable=SC2086
  local_run "" -- $cmd
  checks=$((checks + 1))
  if [[ "$sstatus" == "$lstatus" ]] && cmp -s "$tmp/sout" "$tmp/lout" && cmp -s "$tmp/serr" "$tmp/lerr"; then
    echo "ok    same stdout, stderr and exit: flint $cmd"
  else
    failures=$((failures + 1))
    echo "FAIL  served and local differ: flint $cmd (exit $sstatus vs $lstatus)"
    diff "$tmp/sout" "$tmp/lout" | head -5; diff "$tmp/serr" "$tmp/lerr" | head -5
  fi
done

printf '' | no_tty "$flint" exec local -- sleep 4 >/dev/null 2>&1 &
long_pid=$!
sleep 1
t0=$(python3 -c 'import time; print(time.time())')
expect 0 "another command while an exec runs" "" -- host list
t1=$(python3 -c 'import time; print(time.time())')
check "it is answered at once, not after the exec (several clients)" 'python3 -c "import sys; sys.exit(0 if $t1 - $t0 < 2.5 else 1)"'
wait "$long_pid"
check "and the exec still ends well" '[[ $? == 0 ]]'

cp "$root/scripts/ptyhost.py" "$tmp/"
cat > "$tmp/connect_tty.py" <<'PY'
# On a pseudo-terminal (a ConPTY on Windows, scripts/ptyhost.py).
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ptyhost import spawn
flint, args = sys.argv[1], sys.argv[2:]
p = spawn([flint] + args, rows=24, cols=80)
setsize = p.resize
buf = b""
def pump(until, secs=20):
    global buf
    end = time.time() + secs
    while time.time() < end:
        d = p.read(0.1)
        if d is None:
            return False
        if not d and p.poll() is not None:
            buf += p.read(0.3) or b""
            return False
        buf += d
        if until and until in buf[-4096:]:
            return True
    return False
prompted = asked_master = ready = False
deadline = time.time() + 40
while time.time() < deadline and not ready:
    pump(None, 0.5)
    if b"Master password" in buf:
        asked_master = True
        break
    if b"(yes/no)?" in buf and not prompted:
        prompted = True
        p.write(b"yes\n")
    elif prompted:
        p.write(b"echo READY$((40+2))\n")
        ready = pump(b"READY42", 2)
p.write(b"stty size\n"); size1 = pump(b"24 80")
setsize(40, 100); time.sleep(0.5)
p.write(b"stty size; exit 6\n"); size2 = pump(b"40 100")
pump(None, 10)
code = p.wait(10)
print(json.dumps({"prompted": prompted, "asked_master": asked_master, "size1": size1, "size2": size2,
                  "code": code, "out": buf.decode(errors="replace")}))
PY
checks=$((checks + 1))
pty_out="$(python3 -I "$tmp/connect_tty.py" "$flint" connect tty 2>&1)"
echo "$pty_out" >> "$all_out"
if echo "$pty_out" | python3 -c 'import json,sys; json.loads(sys.stdin.read())' 2>/dev/null; then echo "ok    connect through the app ran on a pty"; else failures=$((failures + 1)); echo "FAIL  connect on a pty: $pty_out"; fi
check "connect never asked for the master password: the app holds the vault" '[[ "$(echo "$pty_out" | json_get "d[\"asked_master\"]")" == "False" ]]'
check "the app relayed the host key question to this terminal" '[[ "$(echo "$pty_out" | json_get "d[\"prompted\"]")" == "True" ]]'
check "the remote PTY started at the terminal's size (24x80)" '[[ "$(echo "$pty_out" | json_get "d[\"size1\"]")" == "True" ]]'
check "a local resize reached the remote PTY (40x100)" '[[ "$(echo "$pty_out" | json_get "d[\"size2\"]")" == "True" ]]'
check "connect exits with the remote shell status" '[[ "$(echo "$pty_out" | json_get "d[\"code\"]")" == "6" ]]'
expect 0 "the key trusted on that terminal was recorded in the app's vault" "" -- --json known-host list
check "localhost is a known host" '[[ "$out" == *"[localhost]:$P"* ]]'

echo "== flint connect on an RDP host opens its tab in the app (milestone 30)"
expect 0 "add an RDP host" "" -- host add served-win --type rdp --hostname 127.0.0.1 --port 9 --user e2e
expect 0 "flint connect on an RDP host" "" -- connect served-win
check "it says the desktop opened in Flint" '[[ "$out" == "Opened served-win in Flint (remote desktop)." ]]'
expect 0 "flint connect --json on an RDP host" "" -- --json connect served-win
check "the JSON names the host and its type" '[[ "$(echo "$out" | json_get "d[\"host\"], d[\"type\"], d[\"opened\"]")" == "('"'"'served-win'"'"', '"'"'rdp'"'"', True)" ]]'
local_run "" -- connect served-win
check "on its own the CLI refuses it: the desktop opens in the app (23)" '[[ $lstatus == 23 && "$(cat "$tmp/lerr")" == *"opens in the Flint app"* ]]'
expect 0 "host rm of the RDP host" "" -- host rm served-win

echo "== caller approval (milestone 12, Principle 12)"
# Under perl, which stays as the parent, each run is a new caller: no grant covers it.
new_caller() {  # <stdin> -- <flint args...>  ($out, $err, $status)
  local input="$1"; shift 2
  printf '%s' "$input" | no_tty perl -e 'exit(system(@ARGV) >> 8)' "$flint" "$@" >"$tmp/out" 2>"$tmp/err"
  status=$?
  out="$(cat "$tmp/out")"; err="$(cat "$tmp/err")"
  { echo "\$ (new caller) flint $*"; echo "$out"; echo "$err"; } >> "$all_out"
}
new_caller "" -- host show deny-me
check "a request the owner denies fails with denied (15)" '[[ $status == 15 && "$err" == *"denied"* ]]'
check "the window names the caller after the program that started flint" 'grep -q "asking the owner to approve flint, started by perl" "$tmp/app.log"'
new_caller "" -- --json host show deny-me
check "denied is a JSON error with --json" '[[ $status == 15 && "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "denied" ]]'
# Milestone 63: phone alerts are off by default; nothing was published for the
# requests above. "alerts-on" makes the page turn them on and send a test.
check "with alerts off, nothing reaches the ntfy server" '[[ ! -s "$tmp/ntfy.log" ]]'
new_caller "" -- host show alerts-on
for _ in $(seq 1 50); do [[ "$(ntfy_count "Test from Flint")" -ge 1 ]] && break; sleep 0.1; done
check "Send test publishes the fixed test text to the topic" '[[ "$(ntfy_count "Test from Flint")" == 1 ]] && grep -q "\"path\": \"/flint-[a-z2-7]\{24\}\"" "$tmp/ntfy.log"'
t0=$(python3 -c 'import time; print(time.time())')
new_caller "" -- host show timeout-me
t1=$(python3 -c 'import time; print(time.time())')
check "a request nobody answers fails with approval_timeout (16)" '[[ $status == 16 && "$err" == *"nobody answered"* ]]'
check "after the wait, not before" 'python3 -c "import sys; sys.exit(0 if 7 < $t1 - $t0 < 20 else 1)"'
check "the client said it was waiting" '[[ "$err" == *"Waiting for approval in Flint"* ]]'
check "the approval it waited for sent one alert, normal priority" '[[ "$(ntfy_count "An agent is waiting for your approval")" == 1 ]] && grep "waiting for your approval" "$tmp/ntfy.log" | grep -q "\"priority\": \"default\""'
check "no alert carries the command, the host or the caller" '! grep -q "timeout-me\|alerts-on\|perl\|Served\|local" "$tmp/ntfy.log"'
new_caller "" -- exec local -- echo deny-me
check "a denied exec runs nothing and says why" '[[ $status == 15 && "$out" != *deny-me* && "$err" == *"denied"* ]]'
check "a session told the client it was waiting" '[[ "$err" == *"Waiting for approval in Flint"* ]]'
# Milestone 15 (D-049): the window shows a long command whole; the log keeps it whole.
long_tail="$(printf 'x%.0s' $(seq 1 600))"
new_caller "" -- exec local -- echo long-cmd "$long_tail" long-cmd-end
check "a long exec allowed in the window runs whole" '[[ $status == 0 && "$out" == *long-cmd-end* ]]'

# One caller, several commands: a grant scoped to one host is reused for it, and
# does not reach another host. Python, not perl: MSYS2's perl forks for each system(),
# and on Windows the fork stays as flint's parent, a new caller per command.
cat > "$tmp/scope.py" <<'PY'
import subprocess, sys
flint, runs = sys.argv[1], sys.argv[2:]
print(",".join(str(subprocess.call([flint] + r.split(" "))) for r in runs))
PY
asked_scope_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
scope_out="$(printf '' | no_tty python3 -I "$tmp/scope.py" "$flint" "exec local -- echo scope-me" "exec local -- echo again" "host list" "exec tty -- echo deny-me" 2>"$tmp/scope.err")"
echo "$scope_out" >> "$all_out"
asked_scope_after=$(grep -c "asking the owner to approve" "$tmp/app.log")
check "a grant for one host runs there, again without asking, and reads" '[[ "$scope_out" == *"0,0,0,"* ]]'
check "another host is outside it and asks again (denied here)" '[[ "$scope_out" == *",15" ]]'
check "two approvals for four commands" '[[ $((asked_scope_after - asked_scope_before)) == 2 ]]'
expect 0 "the grants in force while the vault stays unlocked" "" -- --json vault status

echo "== tokens (milestone 12b, D-046)"
asked_tok_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
new_caller "" -- token create --name nightly --allow exec,read --hosts local
tok="$out"
check "token create, allowed in the window, prints only the token on stdout" '[[ $status == 0 && "$tok" =~ ^flint_[0-9a-f]{16}_[0-9a-f]{64}$ ]]'
check "and says on stderr it is shown this once" '[[ "$err" == *"shows it this once"* ]]'
# One caller twice: a grant never covers token create, so each one asks.
twice_out="$(printf '' | no_tty python3 -I "$tmp/scope.py" "$flint" "token create --name twice-a --allow read" "token create --name twice-b --allow read" 2>"$tmp/twice.err")"
asked_tok_after=$(grep -c "asking the owner to approve" "$tmp/app.log")
check "a caller that created a token is asked again for the next one" '[[ "$twice_out" == *"0,0"* && $((asked_tok_after - asked_tok_before)) == 3 ]]'
new_caller "" -- token create --name deny-me-token --allow read
check "a token the owner denies is not created (denied, 15)" '[[ $status == 15 && "$out" != flint_* ]]'
new_caller "" -- token create --name bad --allow exec --hosts ghost
check "a token for a host the vault lacks never reaches the window" '[[ $status == 3 && "$(grep -c "asking the owner to approve" "$tmp/app.log")" == $((asked_tok_after + 1)) ]]'
asked_use_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
FLINT_TOKEN="$tok" new_caller "" -- exec local -- echo via-token
check "FLINT_TOKEN runs an exec in its scope, with no window" '[[ $status == 0 && "$out" == *via-token* ]]'
FLINT_TOKEN="$tok" new_caller "" -- host list
check "and reads" '[[ $status == 0 && "$out" == *local-web* ]]'
FLINT_TOKEN="$tok" new_caller "" -- exec tty -- echo outside
check "a host outside the token is refused at once (denied)" '[[ $status == 15 && "$out" != *outside* && "$err" == *"does not allow"* ]]'
FLINT_TOKEN="$tok" new_caller "" -- host add tok-host --hostname 10.0.0.9
check "a change the token does not allow is refused" '[[ $status == 15 ]]'
FLINT_TOKEN="$tok" new_caller "" -- token create --name minted --allow read
check "a token cannot create a token" '[[ $status == 15 && "$err" == *"cannot create tokens"* ]]'
FLINT_TOKEN="flint_not-a-token" new_caller "" -- host list
check "a malformed token is refused without echoing it" '[[ $status == 15 && "$err" != *not-a-token* ]]'
FLINT_TOKEN="${tok%?}0" new_caller "" -- host list
[[ "${tok: -1}" == 0 ]] && FLINT_TOKEN="${tok%?}1" new_caller "" -- host list
check "a token with a changed secret is refused" '[[ $status == 15 ]]'
check "none of that asked the owner" '[[ "$(grep -c "asking the owner to approve" "$tmp/app.log")" == $asked_use_before ]]'
expect 0 "token list" "" -- --json token list
check "it lists the token by name, with no secret and no hash" '[[ "$out" == *nightly* && "$out" != *"${tok#flint_*_}"* && "$out" != *\"hash\"* ]]'
expect 0 "token revoke by name" "" -- token revoke nightly
FLINT_TOKEN="$tok" new_caller "" -- exec local -- echo after-revoke
check "a revoked token is refused" '[[ $status == 15 && "$out" != *after-revoke* && "$err" == *revoked* ]]'
local_run "" -- --json token list
check "the CLI on its own lists tokens too, from the vault" '[[ $lstatus == 0 && "$lout" == *revoked* ]]'
local_run "" -- token create --name local --allow read
check "but creates none: that needs Flint (locked)" '[[ $lstatus == 5 && "$lerr" == *"runs in Flint"* ]]'

# `exec --sudo` (milestone 13, D-039, D-047): the real sudo in the Linux image
# (FLINT_E2E_SUDO=1, the e2e user is a sudoer with that password), a stand-in on
# macOS (scripts/test.sh). Either way the password is flint-e2e-login-pw, and the
# page types it in the window when the argv names typed-pw or save-pw.
if [[ -n "${FLINT_FAKE_SUDO_DIR:-}" || -n "${FLINT_E2E_SUDO:-}" ]]; then
  echo "== exec --sudo (milestone 13)"
  SUDO_PW="flint-e2e-login-pw"
  root_check='if [ "$(id -u)" = 0 ] || [ -n "$FAKE_SUDO_ROOT" ]; then echo as-root; fi'
  asked_sudo_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
  new_caller "" -- exec local --sudo -- sh -c "$root_check" typed-pw
  check "exec --sudo runs as root with the password typed in the window" '[[ $status == 0 && "$out" == as-root ]]'
  check "the caller sees neither sudo's prompt nor the password" '[[ "$err$out" != *flint-sudo* && "$err$out" != *"$SUDO_PW"* ]]'
  new_caller "" -- exec local --sudo -- true deny-me
  check "a sudo command the owner denies fails with denied (15)" '[[ $status == 15 ]]'
  new_caller "" -- exec local --sudo -- true wrong-pw
  check "a wrong sudo password fails with sudo_password (18)" '[[ $status == 18 && "$err" == *"refused the password"* ]]'
  new_caller "" -- --json exec local --sudo -- sh -c "$root_check" save-pw
  check "--json captures a sudo command's output" '[[ $status == 0 && "$(echo "$out" | json_get "d[\"stdout\"]")" == as-root* ]]'
  local_run "" -- --json host show local
  check "the window saved the sudo password for the host, as asked" '[[ "$(echo "$lout" | json_get "d[\"has_sudo_password\"]")" == "True" && "$lout" != *"$SUDO_PW"* ]]'
  sudo_out="$(printf '' | no_tty python3 -I "$tmp/scope.py" "$flint" "host list" "exec local --sudo -- echo first" "exec local --sudo -- echo second" 2>"$tmp/sudo.err")"
  echo "$sudo_out" >> "$all_out"
  asked_sudo_after=$(grep -c "asking the owner to approve" "$tmp/app.log")
  check "no grant covers sudo: each command is asked for, with the saved password" '[[ "$sudo_out" == *"0,0,0"* && $((asked_sudo_after - asked_sudo_before)) == 7 ]]'
  FLINT_TOKEN="$tok" new_caller "" -- exec local --sudo -- id
  check "a token never runs sudo" '[[ $status == 15 && "$err" == *"cannot run commands as root"* ]]'
  new_caller "" -- exec nope --sudo -- id
  check "sudo on a host the vault lacks never reaches the window" '[[ $status == 3 && "$(grep -c "asking the owner to approve" "$tmp/app.log")" == $asked_sudo_after ]]'
  if [[ -n "${FLINT_FAKE_SUDO_DIR:-}" ]]; then
    touch "$FLINT_FAKE_SUDO_DIR/not-a-sudoer"
    new_caller "" -- exec local --sudo -- id
    check "a login user who may not sudo fails with not_sudoer (17)" '[[ $status == 17 && "$err" == *"may not use sudo"* ]]'
    rm -f "$FLINT_FAKE_SUDO_DIR/not-a-sudoer"
  fi
  check "no sudo password in the app log" '! grep -q "$SUDO_PW" "$tmp/app.log"'

  # Root for a while (milestone 57, D-117 (1)-(2), D-126 (4), Principle 12). One caller
  # (period.py) is given 2 minutes of root on `local`; its next sudo there runs with
  # no window, while a plain exec, sudo on another host and another caller still ask;
  # turning the switch off ends the period mid-way. The host has its saved password.
  echo "== root for a while (milestone 57)"
  cat > "$tmp/period.py" <<'PY'
import os, subprocess, sys, time
flint, gate, runs = sys.argv[1], sys.argv[2], sys.argv[3:]
codes = []
for r in runs:
    if r == "WAIT":
        open(gate + ".ready", "w").close()
        for _ in range(1200):
            if os.path.exists(gate):
                break
            time.sleep(0.1)
        continue
    codes.append(str(subprocess.call([flint] + r.split(" "))))
print("codes=" + ",".join(codes))
PY
  asked_root_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
  new_caller "" -- exec local --sudo -- true period-2m
  check "with Allow sudo for a while off (the default), the window offers no period: this one command only" '[[ $status == 0 ]] && grep -q "\[page\] ok   the root window offers no period while" "$tmp/app.log"'
  new_caller "" -- exec local --sudo -- true periods-on
  check "the switch turned on (that request denied)" '[[ $status == 15 ]] && grep -q "\[page\] ok   Allow sudo for a while turned on" "$tmp/app.log"'
  gate="$tmp/period-go"; rm -f "$gate" "$gate.ready"
  (printf '' | no_tty python3 -I "$tmp/period.py" "$flint" "$gate" \
    "exec local --sudo -- echo period-2m" "exec local --sudo -- echo in-period" \
    "exec local -- echo plain-exec deny-me" "exec tty --sudo -- true deny-me" \
    "WAIT" "exec local --sudo -- echo after-off deny-me" >"$tmp/period.out" 2>"$tmp/period.err") &
  period_pid=$!
  for _ in $(seq 1 1200); do [[ -e "$gate.ready" ]] && break; sleep 0.1; done
  check "the period was given, for one host, and logged without naming it" 'grep -q "allowed .* to run commands as root on one host (2m)" "$tmp/app.log"'
  new_caller "" -- exec local --sudo -- true deny-me
  check "another caller is outside the period: its sudo asks (denied here)" '[[ $status == 15 ]]'
  new_caller "" -- exec local --sudo -- true periods-off
  check "the switch turned off" '[[ $status == 15 ]] && grep -q "\[page\] ok   Allow sudo for a while turned off" "$tmp/app.log"'
  check "turning it off ended the period" 'grep -q "sudo for a while turned off; 1 root period(s) ended" "$tmp/app.log"'
  touch "$gate"; wait "$period_pid"
  period_out="$(cat "$tmp/period.out")"
  { echo "\$ period.py"; echo "$period_out"; cat "$tmp/period.err"; } >> "$all_out"
  asked_root_after=$(grep -c "asking the owner to approve" "$tmp/app.log")
  check "inside the period the next sudo ran with no window, as root" '[[ "$period_out" == *in-period* && "$period_out" == *"codes=0,0,"* ]]'
  check "a plain exec and sudo on another host still asked (denied here)" '[[ "$period_out" == *"codes=0,0,15,15,"* ]]'
  check "after the switch went off the same caller is asked again (denied here)" '[[ "$period_out" == *"codes=0,0,15,15,15" && "$period_out" != *after-off* ]]'
  # period-2m twice (off, then on), periods-on, plain exec, tty, another caller,
  # periods-off, after-off: the in-period command alone did not ask.
  check "eight approvals for nine requests" '[[ $((asked_root_after - asked_root_before)) == 8 ]]'
  check "no sudo password in the app log, still" '! grep -q "$SUDO_PW" "$tmp/app.log"'
else
  echo "skip  exec --sudo (no sudo to run against: macOS stand-in or FLINT_E2E_SUDO=1)"
fi

echo "== flint cp through the app (milestone 16)"
cpd="$tmp/cp"; mkdir -p "$cpd/remote" "$cpd/here/site/sub"
head -c 300000 /dev/urandom > "$cpd/here/blob.bin"
printf 'a\n' > "$cpd/here/site/a.txt"; printf 'b\n' > "$cpd/here/site/sub/b.txt"
asked_cp_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
new_caller "" -- cp "$cpd/here/blob.bin" "local:$cpd/remote/" --accept-new-host-key
check "a cp from a new caller asks, then uploads byte for byte" '[[ $status == 0 && "$(grep -c "asking the owner to approve" "$tmp/app.log")" -gt $asked_cp_before ]] && cmp -s "$cpd/here/blob.bin" "$cpd/remote/blob.bin"'
new_caller "" -- cp "$cpd/here/blob.bin" "local:$cpd/remote/deny-me.bin"
check "a denied cp copies nothing" '[[ $status == 15 && ! -e "$cpd/remote/deny-me.bin" ]]'
expect 0 "cp -r --json uploads a folder through the app" "" -- --json cp -r "$cpd/here/site" "local:$cpd/remote/"
check "the folder arrived" 'diff -r "$cpd/here/site" "$cpd/remote/site" >/dev/null'
check "--json counts its files" '[[ "$(echo "$out" | json_get "len(d[\"files\"])")" == "2" ]]'
pushd "$cpd/here" >/dev/null
expect 0 "a download to a relative path lands in the CLI's folder" "" -- cp "local:$cpd/remote/blob.bin" ./back.bin
popd >/dev/null
check "the download is byte for byte, written by the CLI" 'cmp -s "$cpd/here/blob.bin" "$cpd/here/back.bin"'
expect 20 "an existing file is refused through the app too" "" -- --json cp "$cpd/here/blob.bin" "local:$cpd/remote/"
check "with its JSON code" '[[ "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "exists" ]]'
for cmd in "cp $cpd/here/nope local:$cpd/remote/" "cp local:$cpd/remote/blob.bin $cpd/no/such/" "--json cp -r local:$cpd/remote/site $cpd/here/site/sub/b.txt"; do
  # shellcheck disable=SC2086
  printf '' | no_tty "$flint" $cmd >"$tmp/sout" 2>"$tmp/serr"; sstatus=$?
  # shellcheck disable=SC2086
  local_run "" -- $cmd
  checks=$((checks + 1))
  if [[ "$sstatus" == "$lstatus" ]] && cmp -s "$tmp/sout" "$tmp/lout" && cmp -s "$tmp/serr" "$tmp/lerr"; then
    echo "ok    same stdout, stderr and exit: flint $cmd"
  else
    failures=$((failures + 1))
    echo "FAIL  served and local differ: flint $cmd (exit $sstatus vs $lstatus)"
    diff "$tmp/sout" "$tmp/lout" | head -5; diff "$tmp/serr" "$tmp/lerr" | head -5
  fi
done
echo "== flint cp between two hosts through the app (milestone 18)"
# One caller: a grant for `local` alone does not reach a copy to `tty` (behind it), so
# the window asks again and proposes both hosts; that grant then covers the next copy.
asked_relay_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
relay_out="$(printf '' | no_tty python3 -I "$tmp/scope.py" "$flint" "exec local -- echo scope-me" "cp local:$cpd/here/blob.bin tty:$cpd/remote/scope-me-relay.bin" "cp local:$cpd/here/blob.bin tty:$cpd/remote/again-relay.bin" "exec tty -- echo both" 2>"$tmp/relay.err")"
echo "$relay_out" >> "$all_out"
asked_relay_after=$(grep -c "asking the owner to approve" "$tmp/app.log")
check "a copy between two hosts runs through the app, byte for byte" '[[ "$relay_out" == *"0,0,0,0"* ]] && cmp -s "$cpd/here/blob.bin" "$cpd/remote/scope-me-relay.bin" && cmp -s "$cpd/here/blob.bin" "$cpd/remote/again-relay.bin"'
check "a grant for one host is not enough: it asks again, then the grant reaches both" '[[ $((asked_relay_after - asked_relay_before)) == 2 ]]'
new_caller "" -- token create --name relay-one --allow exec --hosts local
rtok="$out"
FLINT_TOKEN="$rtok" new_caller "" -- cp "local:$cpd/here/blob.bin" "tty:$cpd/remote/token-relay.bin"
check "a token for one of the two hosts is refused (denied)" '[[ $status == 15 && ! -e "$cpd/remote/token-relay.bin" && "$err" == *"does not allow this"* ]]'
expect 0 "token revoke relay-one" "" -- token revoke relay-one
check "no partial file is left" '[[ -z "$(find "$cpd" -name "*.flint-part")" ]]'

echo "== tunnels through the app (milestone 22)"
# Connects n times at once to 127.0.0.1:<port> and prints what each one heard first
# (the second sshd's banner through the tunnel), "closed" when nothing listens, or
# "silent" when something accepts and says nothing.
banner() {
  python3 -I -c 'import socket, sys
p, n = int(sys.argv[1]), int(sys.argv[2])
try:
    ss = [socket.create_connection(("127.0.0.1", p), timeout=5) for _ in range(n)]
except ConnectionRefusedError:
    print("closed"); sys.exit(0)
try:
    print(",".join(s.recv(7).decode() for s in ss))
except OSError:
    print("silent")' "$1" "$2"
}
TP="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
P2="$FLINT_TEST_SSH_PORT2"
expect 0 "tunnel add through the app" "" -- tunnel add local fwd --local "$TP" --to "127.0.0.1:$P2"
expect 0 "a tunnel the owner will deny" "" -- tunnel add local deny-me --local "$((TP + 1))" --to "127.0.0.1:$P2"
expect 0 "a tunnel on a port already in use" "" -- tunnel add local busy --local "$P" --to "127.0.0.1:$P2"
asked_tun_before=$(grep -c "asking the owner to approve" "$tmp/app.log")
new_caller "" -- tunnel up local:fwd --accept-new-host-key
check "tunnel up from a new caller asks, then listens" '[[ $status == 0 && "$out" == "Tunnel '"'"'local:fwd'"'"' is listening on 127.0.0.1:$TP, to 127.0.0.1:$P2 as local sees it."* && "$(grep -c "asking the owner to approve" "$tmp/app.log")" -gt $asked_tun_before ]]'
check "two connections at once reach the destination through it" '[[ "$(banner "$TP" 2)" == "SSH-2.0,SSH-2.0" ]]'
expect 0 "tunnel status --json" "" -- --json tunnel status local:fwd
check "it is listening on its port" '[[ "$(echo "$out" | json_get "d[\"state\"], d[\"listen\"]")" == "('"'"'listening'"'"', '"'"'127.0.0.1:$TP'"'"')" ]]'
expect 0 "tunnel up again changes nothing" "" -- tunnel up local:fwd
check "still the one listener" '[[ "$(banner "$TP" 1)" == "SSH-2.0" ]]'
expect 22 "a port in use fails with port_in_use" "" -- --json tunnel up local:busy
check "as a JSON error with its code" '[[ "$(echo "$err" | json_get "d[\"error\"][\"code\"]")" == "port_in_use" ]]'
new_caller "" -- tunnel up local:busy
check "a new caller's tunnel on a taken port is shown as such, and denied" '[[ $status == 15 ]]'
new_caller "" -- tunnel up local:deny-me
check "a denied tunnel opens no port" '[[ $status == 15 && "$(banner "$((TP + 1))" 1)" == "closed" ]]'
new_caller "" -- tunnel up local:nope
check "an unknown tunnel never reaches the window" '[[ $status == 3 ]]'
expect 0 "tunnel status lists what runs" "" -- tunnel status
check "fwd, listening, and nothing else" '[[ "$out" == *"local:fwd"*"listening"* && "$out" != *"local:busy"* && "$out" != *"deny-me"* ]]'
expect 0 "tunnel ls in the app knows the state" "" -- --json tunnel ls local
check "fwd listening, busy stopped" '[[ "$(echo "$out" | json_get "sorted((t[\"name\"], t[\"state\"]) for t in d)")" == "[('"'"'busy'"'"', '"'"'stopped'"'"'), ('"'"'deny-me'"'"', '"'"'stopped'"'"'), ('"'"'fwd'"'"', '"'"'listening'"'"')]" ]]'
expect 0 "tunnel down" "" -- tunnel down local:fwd
check "it says stopped and the port is closed" '[[ "$out" == *"is stopped"* && "$(banner "$TP" 1)" == "closed" ]]'
expect 0 "tunnel down again is not an error" "" -- --json tunnel down local:fwd
check "still stopped" '[[ "$(echo "$out" | json_get "d[\"state\"]")" == "stopped" ]]'
expect 0 "tunnel up through a jump host" "" -- tunnel add tty jumped --local "$((TP + 2))" --to "127.0.0.1:$P2"
expect 0 "starts" "" -- tunnel up tty:jumped --accept-new-host-key
check "and reaches the destination through both hops" '[[ "$(banner "$((TP + 2))" 1)" == "SSH-2.0" ]]'
expect 0 "tunnel rm stops a running tunnel" "" -- tunnel rm tty:jumped
check "its port closes" '[[ "$(banner "$((TP + 2))" 1)" == "closed" ]]'

echo "== another vault"
expect 5 "another vault than the app's: locked, with no terminal" "" -- --vault "$other" host list
check "it names the vault Flint has open" '[[ "$err" == *"Flint has vault"* ]]'
expect 0 "and opens with its master password" "$MASTER"$'\n' -- --vault "$other" host list --master-stdin
expect 0 "make the served vault current again" "" -- vault use "$vault"
expect 0 "vault unlock: Flint already holds it" "" -- vault unlock
check "it says so" '[[ "$out" == *"in Flint"* ]]'

echo "== the held vault named through a symbolic link is the held vault (milestone 41)"
# Windows: a junction (mklink /J), which needs no Developer Mode; a symbolic link does,
# and the desktop session's task is not elevated.
if [[ $win == 1 ]]; then MSYS2_ARG_CONV_EXCL="*" cmd /c mklink /J "$(cygpath -w "$tmp/link")" "$(cygpath -w "$tmp")" >/dev/null; else ln -s "$tmp" "$tmp/link"; fi
expect 0 "a served command through the link" "" -- --vault "$tmp/link/served.flint" --json vault status
check "it is the app's vault, unlocked" '[[ "$(echo "$out" | json_get "d[\"unlocked\"]")" == "True" ]]'
expect 4 "vault merge through the link is refused while the app holds it" "$MASTER"$'\n' -- --vault "$tmp/link/served.flint" vault merge "$other" --master-stdin
check "it says to lock it first" '[[ "$err" == *"lock it in Flint first"* ]]'
expect 4 "and so is vault passwd" "$MASTER"$'\n'"$MASTER-2"$'\n' -- --vault "$tmp/link/served.flint" vault passwd --master-stdin --new-master-stdin
expect 4 "vault merge by its own path too" "$MASTER"$'\n' -- vault merge "$other" --master-stdin
expect 0 "make the served vault current again" "" -- vault use "$vault"

echo "== a second launch of Flint shows the running one and exits (milestone 14)"
second_start=$(date +%s)
second_status=0
env -u FLINT_GUI_E2E timeout 20 "${app[@]}" >"$tmp/second.log" 2>&1 || second_status=$?
second_took=$(( $(date +%s) - second_start ))
check "the second launch exits at once, with status 0" '[[ $second_status == 0 && $second_took -lt 10 ]]'
check "it says Flint is already running" 'grep -q "already running" "$tmp/second.log"'
check "the running app is still serving" 'sock_up "$sock"'
expect 0 "and the CLI is still served" "" -- --json vault status

echo "== a rename, then the stop host"
expect 0 "vault rename" "" -- vault rename "Served Renamed"
check "the recent list has the new name" 'grep -q "Served Renamed" "$FLINT_CONFIG_DIR/vaults.json"'
echo "== lock from the CLI, then a command asks the window to unlock"
expect 0 "a tunnel up before the lock" "" -- tunnel up local:fwd
expect 0 "vault lock locks the window" "" -- vault lock
check "a running tunnel keeps running while the vault is locked" '[[ "$(banner "$TP" 1)" == "SSH-2.0" ]]'
expect 5 "tunnel status on the locked vault: locked" "" -- tunnel status local:fwd
expect 0 "vault status: locked" "" -- --json vault status
check "status says locked" '[[ "$(echo "$out" | json_get "d[\"unlocked\"]")" == "False" ]]'
check "and why: locked by the CLI (milestone 61)" '[[ "$(echo "$out" | json_get "d[\"lock_reason\"]")" == "cli" ]]'
expect 0 "vault status in text names the reason" "" -- vault status
check "it says locked by flint vault lock" '[[ "$out" == *"locked (locked by \`flint vault lock\`)"* ]]'
# Milestone 61: the page leaves a request naming timeout-me unanswered, so the command
# waits the approval wait (8 s here) for the unlock, then fails with locked.
locked_t0=$(date +%s)
expect 5 "a command on the locked vault nobody unlocks waits, then: locked" "" -- exec local -- echo timeout-me
locked_took=$(( $(date +%s) - locked_t0 ))
check "it waited for the unlock, up to the approval wait" '[[ "$err" == *"Waiting for vault"*"up to 8 s"* && $locked_took -ge 7 ]]'
check "it says the vault was not unlocked in time" '[[ "$err" == *"was not unlocked in Flint within 8 s"* ]]'
check "a locked Flint with a command waiting sent one high-priority alert" '[[ "$(ntfy_count "Flint is locked and an agent is waiting")" == 1 ]] && grep "Flint is locked" "$tmp/ntfy.log" | grep -q "\"priority\": \"high\""'
# A long command, so the lock screen's request offers "Show full command" (M15, 16e1b).
# The page checks it, then unlocks with Allow: the command waits through that unlock
# and runs (D-134 (3)).
expect 0 "a command on the locked vault, with no terminal, waits for the unlock and runs" "" -- exec local -- echo locked-long "$long_tail" locked-long-end
check "it said it was waiting, then ran" '[[ "$err" == *"Waiting for vault"* && "$out" == *"locked-long-end"* ]]'
for _ in $(seq 1 300); do
  grep -q "leaves the lock screen asking" "$tmp/app.log" && break
  grep -q "\[page\] FAIL\|check failed" "$tmp/app.log" && break
  sleep 0.2
done
expect 0 "vault unlock: Flint holds it again" "" -- vault unlock
expect 0 "and the CLI is served again" "" -- --json vault status
check "status says unlocked" '[[ "$(echo "$out" | json_get "d[\"unlocked\"]")" == "True" ]]'
check "unlocking with Allow ticked allowed the command that asked" 'grep -q "allowed flint, started by .* (1h) at unlock" "$tmp/app.log"'
asked_after_unlock=$(grep -c "asking the owner to approve" "$tmp/app.log")

# Linux, on a private session bus only (scripts/linux/inside.sh): never on a
# desktop's real bus, where every program would hear the screensaver turn on.
if [[ "${FLINT_TEST_PRIVATE_DBUS:-}" == 1 ]]; then
  echo "== a screensaver turning on locks the vault (D-Bus)"
  dbus-send --session --type=signal /org/gnome/ScreenSaver org.gnome.ScreenSaver.ActiveChanged boolean:true
  # The app's log, not `vault status`: the page unlocks again as soon as it sees the
  # lock screen, so a status poll can miss a lock that did happen.
  for _ in $(seq 1 150); do
    grep -q "vault locked (screen)" "$tmp/app.log" && break
    sleep 0.1
  done
  check "ActiveChanged(true) of org.gnome.ScreenSaver locks the vault" 'grep -q "vault locked (screen)" "$tmp/app.log"'
  for _ in $(seq 1 200); do
    st="$(printf '' | no_tty "$flint" --json vault status 2>/dev/null | json_get 'd["unlocked"]')"
    [[ "$st" == "True" ]] && break
    sleep 0.1
  done
  check "the window unlocks it again" '[[ "$st" == "True" ]]'
fi

expect 0 "add the stop host" "" -- host add e2e-stop --hostname 10.0.0.9
check "the lock ended the whole-vault grant: a write asks again" '[[ $(grep -c "asking the owner to approve" "$tmp/app.log") -gt $asked_after_unlock ]]'

# Milestone 56: the live notice of what a grant runs. One caller, three commands under
# one grant (the page allows it for the whole vault, notices on by default); the page
# checks the notice, View while the sleep runs, the bell and Stop.
for _ in $(seq 1 3000); do grep -q "waiting for grant notices" "$tmp/app.log" 2>/dev/null && break; kill -0 "$app_pid" 2>/dev/null || break; sleep 0.1; done
notice_out="$(printf '' | no_tty python3 -I "$tmp/scope.py" "$flint" "exec local -- echo notice-one" "exec local -- exit 5" "exec local -- sleep 6" 2>"$tmp/notice.err")"
echo "$notice_out" >> "$all_out"
check "three commands under one grant end 0, 5 and 0" '[[ "$notice_out" == *"0,5,0" ]]'
for _ in $(seq 1 600); do grep -q "grant notices checked\|FAILED at" "$tmp/app.log" 2>/dev/null && break; sleep 0.1; done
check "the approval window offered the notice, ticked" 'grep -q "ok   the approval window offers Notify me of each command" "$tmp/app.log"'

# Milestone 50: a long, silent command through the app while it quits. The page waits
# for it, then quits: the app gives it 5 s, then cuts it, and exits (the Relaunch
# that hung behind a long `flint exec`).
# Only once the page waits for it: an exec earlier would add to the activity log the
# page is still counting.
for _ in $(seq 1 3000); do grep -q "waiting for a long flint exec" "$tmp/app.log" 2>/dev/null && break; kill -0 "$app_pid" 2>/dev/null || break; sleep 0.1; done
quit_t0=$(date +%s)
no_tty "$flint" exec local -- sleep 120 >"$tmp/longexec.out" 2>"$tmp/longexec.err" &
longexec_pid=$!
for _ in $(seq 1 300); do kill -0 "$app_pid" 2>/dev/null || break; sleep 0.1; done
quit_t1=$(date +%s)
longexec_status=0
wait "$longexec_pid" || longexec_status=$?
quit_t2=$(date +%s)
echo "diag: quit $((quit_t1 - quit_t0)) s after the long exec started; the exec ended $((quit_t2 - quit_t0)) s after, status $longexec_status: $(tr '\n' ' ' < "$tmp/longexec.err" | cut -c1-200)"
check "quitting cuts a running flint exec instead of waiting for it" '[[ $((quit_t2 - quit_t0)) -lt 60 && $longexec_status != 0 ]]'
app_status=0
wait "$app_pid" || app_status=$?
app_pid=""
# 137 is a SIGKILL (on Linux in Docker, the OOM killer), 139 a SIGSEGV.
echo "diag: the app exited with status $app_status"
sed 's/^/app: /' "$tmp/app.log" | grep -E "ok |FAILED|checks passed|e2e:|page text|locks on|vault locked|window:|diag:" || true
if ! grep -q "^e2e: pass" "$tmp/app.log"; then
  echo "diag: the app log's last lines that are not the page's:"
  grep -v '^\[page\]' "$tmp/app.log" | tail -20 | sed 's/^/app: /'
fi
check "the window checks passed" 'grep -q "^e2e: pass" "$tmp/app.log"'
check "a click beside the approval window does not deny it" 'grep -q "ok   a click beside the approval window" "$tmp/app.log" && ! grep -q "FAIL a click beside" "$tmp/app.log"'
check "the approval countdown shows the time left" 'grep -q "ok   the countdown shows the time left" "$tmp/app.log" && ! grep -q "FAIL the countdown" "$tmp/app.log"'
for what in "the approval window says copy files with the direction, the host and both paths" "a copy proposes running commands on that host" "the approval window names both hosts of a copy between two" "a copy between two hosts proposes a grant for both" "the approval window says how much of a long command is left" "Show full command opens the whole command" "Esc closes the full command and leaves the request waiting" "the approval window names the tunnel, where it listens and what it reaches" "the approval window says the port is in use and offers no Allow"; do
  check "$what" 'grep -q "ok   $what" "$tmp/app.log" && ! grep -q "FAIL $what" "$tmp/app.log"'
done
check "the socket file is removed when the app quits" '[[ ! -e "$sock" ]]'
# Milestone 39 (D-094): the log lives in this machine's activity file, never in the vault.
act_files=("$FLINT_CONFIG_DIR"/activity/*.db)
# One file per vault opened here: "Served" and "Other".
check "the activity log is a file of this machine's per vault, in the config folder" '[[ ${#act_files[@]} -eq 2 && -s "${act_files[0]}" && -s "${act_files[1]}" ]]'
check_modes "the activity folder is owner-only (0700) and its files 0600" '[[ "$(file_mode "$FLINT_CONFIG_DIR/activity")" == "700" && "$(file_mode "${act_files[0]}")" == "600" && "$(file_mode "${act_files[1]}")" == "600" ]]'
check "the activity files and the backup are encrypted" '! grep -qa "long-cmd-end" "${act_files[@]}" && [[ -s "$tmp/activity-backup.db" ]] && ! grep -qa "long-cmd-end" "$tmp/activity-backup.db" && ! grep -qa "SQLite format" "$tmp/activity-backup.db"'
check "quitting Flint closed the tunnel it ran" '[[ "$(banner "$TP" 1)" == "closed" ]]'

expect 5 "with the app gone, the CLI is on its own again: locked" "" -- host list
expect 0 "vault status with the app gone" "" -- --json vault status
check "it says Flint is not running (milestone 61)" '[[ "$(echo "$out" | json_get "d[\"lock_reason\"]")" == "flint_not_running" ]]'

echo "== with Flint closed, flint starts it on its unlock screen (D-042)"
E2E_MASTER="$MASTER" python3 -I - "$root/scripts/serve-e2e-launch.js" "$tmp/launch.js" <<'PY'
import os, sys
src = open(sys.argv[1], encoding="utf-8").read().replace("@@MASTER@@", os.environ["E2E_MASTER"])
open(sys.argv[2], "w", encoding="utf-8").write(src)
PY
if [[ "$(uname -s)" == Darwin ]]; then real_app="$root/build/gui/Flint.app/Contents/MacOS/Flint"; else real_app="$root/scripts/linux/xvfb-flint.sh"; fi
# What `flint` starts: the app, its output kept for this report. On Windows the CLI
# starts gui\Flint.exe beside it itself (CreateProcessW, detached: no script, no
# output to keep), so FLINT_APP is empty there and the page's verdict is read from the
# socket going away once the page has passed and quit.
launch_app="$tmp/launch-app.sh"
printf '#!/usr/bin/env bash\nexec "%s" >"%s" 2>&1\n' "$real_app" "$tmp/launched.log" > "$launch_app"
chmod +x "$launch_app"
[[ $win == 1 ]] && launch_app=""
# The started page unlocks as soon as it sees the request: the command waits for that
# unlock and then runs (milestone 61, D-134 (3)).
FLINT_APP="$launch_app" FLINT_GUI_E2E="$tmp/launch.js" expect 0 "a command with Flint closed starts it, waits for the unlock and runs" "" -- host list
check "it said it was waiting for the unlock" '[[ "$err" == *"Waiting for vault"* ]]'
check "it lists the hosts" '[[ "$out" == *e2e-stop* ]]'
check "Flint is running and serving" 'sock_up "$sock"'
expect 0 "vault unlock: already unlocked" "" -- vault unlock
expect 0 "the command runs again in the app it started" "" -- host list
expect 0 "add the second stop host" "" -- host add e2e-stop-2 --hostname 10.0.0.10
launched_t0=$(date +%s)
for _ in $(seq 1 300); do sock_up "$sock" || break; sleep 0.1; done
launched_t1=$(date +%s)
check "the launched app quit when done" '! sock_up "$sock"'
for _ in $(seq 1 100); do grep -q "^e2e:" "$tmp/launched.log" 2>/dev/null && break; sleep 0.1; done
launched_t2=$(date +%s)
if [[ -n "${FLINT_E2E_KEEP:-}" && -f "$tmp/launched.log" ]]; then cp "$tmp/launched.log" "$FLINT_E2E_KEEP/" 2>/dev/null || true; fi
if [[ $win != 1 ]] && ! grep -q "^e2e: pass" "$tmp/launched.log" 2>/dev/null; then
  echo "diag: the socket went away $((launched_t1 - launched_t0)) s after the last command, the log waited $((launched_t2 - launched_t1)) s more"
  echo "diag: launched.log: $(wc -c < "$tmp/launched.log" 2>/dev/null || echo missing) bytes, $(tr -cd '\000' < "$tmp/launched.log" 2>/dev/null | wc -c) NUL; its last lines:"
  tail -15 "$tmp/launched.log" 2>/dev/null | cat -v | LC_ALL=C cut -c1-200 | sed 's/^/diag:   /'
  echo "diag: Flint processes still running:"
  ps -eo pid,ppid,etimes,args 2>/dev/null | grep -E "[F]lint|[x]vfb" | cut -c1-200 | sed 's/^/diag:   /' || true
fi
sed 's/^/launched app: /' "$tmp/launched.log" 2>/dev/null | grep -E "ok |FAILED|e2e:" || true
if [[ $win == 1 ]]; then
  echo "skip  the launched app's log (detached on Windows: its page passed if it quit, above)"
else
  check "the launched app's checks passed" 'grep -q "^e2e: pass" "$tmp/launched.log"'
fi

echo "== no secret left the app (Principle 6)"
check "no password in any output" '! grep -q -e "$HOST_PW" -e "$CRED_PW" "$all_out"'
check "no private key in any output" '! grep -q "PRIVATE KEY" "$all_out"'
check "no password in the app log" '! grep -q -e "$HOST_PW" -e "$CRED_PW" "$tmp/app.log"'
check "no token in the app log" '! grep -q "${tok#flint_*_}" "$tmp/app.log"'

echo
echo "serve-e2e: $((checks - failures))/$checks checks passed"
[[ "$failures" == 0 ]]
