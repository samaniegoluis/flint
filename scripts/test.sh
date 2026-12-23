#!/usr/bin/env bash
# Runs every cfire test suite in src/ against a throwaway sshd on 127.0.0.1.
#
#   scripts/test.sh            # every suite in src/, then scripts/release-test.sh
#   scripts/test.sh src/adapters/ssh
#   scripts/test.sh -j 4       # four suites at a time (milestone 84)
#   scripts/test.sh -j 1       # one `cfire test` over every suite, as before 84
#
# -j N (or FLINT_TEST_JOBS): how many suites run at once; the default is the cores less
# one. Each suite is its own `cfire test`, its output kept and printed whole, in order,
# with cfire's summary line at the end. The suites in FLINT_TEST_SERIAL (default below:
# they time sockets, sleeps or deadlines) run after the others, so they never share the
# machine with the pool's compile, and beside each other (FLINT_TEST_SERIAL_JOBS, default
# -j's N; 1 runs them one at a time): they share no server, and their time is their own
# sleeps (D-168). A suite that fails only in parallel is understood, never rerun into a
# pass (CLAUDE.md rule 9): it is fixed, or runs alone with a note.
#
# The sshd uses its own host key, user key and config in a temp dir, listens only on
# loopback, accepts only that user key, and is killed on exit. No root, no changes
# to the system sshd or ~/.ssh.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
jobs="${FLINT_TEST_JOBS:-}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    -j) jobs="$2"; shift 2 ;;
    -j*) jobs="${1#-j}"; shift ;;
    --jobs=*) jobs="${1#--jobs=}"; shift ;;
    *) break ;;
  esac
done
whole_run=0
. "$root/scripts/check-lock.sh" && flint_check_lock  # one check run at a time (D-176)
if [[ $# -gt 0 ]]; then targets=("$@"); else targets=(src); whole_run=1; fi
if [[ -z "$jobs" ]]; then
  cores="$(getconf _NPROCESSORS_ONLN 2>/dev/null || nproc 2>/dev/null || echo 2)"
  jobs=$((cores > 1 ? cores - 1 : 1))
fi
[[ "$jobs" =~ ^[1-9][0-9]*$ ]] || { echo "test.sh: -j wants a number of suites, not '$jobs'" >&2; exit 2; }
# The suites run after the pool (milestone 83's notes, docs/check-times.md): ssh (the
# test sshds, sleeps), rdp (FreeRDP's sample server, sleeps), vaultremote (the one test
# vault server), drivers/vault-server (real listeners and deadlines), keychain (the OS
# keychain), uievents (sleeps). Each uses its own server, so they run beside each other.
serial_jobs="${FLINT_TEST_SERIAL_JOBS:-$jobs}"
[[ "$serial_jobs" =~ ^[1-9][0-9]*$ ]] || { echo "test.sh: FLINT_TEST_SERIAL_JOBS wants a number, not '$serial_jobs'" >&2; exit 2; }
serial_suites="${FLINT_TEST_SERIAL-src/adapters/ssh src/adapters/rdp src/adapters/vaultremote src/drivers/vault-server src/adapters/keychain src/adapters/uievents}"
port="${FLINT_TEST_SSH_PORT:-2222}"
port2="${FLINT_TEST_SSH_PORT2:-2223}"
sshd_bin="$(command -v sshd || echo /usr/sbin/sshd)"

tmp="$(mktemp -d "${TMPDIR:-/tmp}/flint-sshd.XXXXXX")"
cleanup() {
  # The run's own status, kept through the cleanup.
  local st=$?
  for f in "$tmp"/sshd*.pid; do [[ -f "$f" ]] && kill "$(cat "$f")" 2>/dev/null; done
  # `|| true`: under set -e, the stopped server's status would end the cleanup here, and
  # so would a kill of a server that already died (milestone 102: a crashed RDP test
  # server left the vault server running, and every later run failed on its port).
  [[ -n "${rdp_pid:-}" ]] && { kill "$rdp_pid" 2>/dev/null || true; wait "$rdp_pid" 2>/dev/null || true; }
  [[ -n "${clip_pid:-}" ]] && { kill "$clip_pid" 2>/dev/null || true; wait "$clip_pid" 2>/dev/null || true; }
  # CF-245's pin (below), if the run stopped while the suites ran.
  [[ -n "${pin_pid:-}" ]] && { kill "$pin_pid" 2>/dev/null || true; wait "$pin_pid" 2>/dev/null || true; rm -f "$pin_file" "$pin_file.tmp"; }
  [[ -n "${vault_pid:-}" ]] && { kill "$vault_pid" 2>/dev/null || true; wait "$vault_pid" 2>/dev/null || true; }
  [[ -n "${SSH_AGENT_PID:-}" ]] && kill "$SSH_AGENT_PID" 2>/dev/null
  rm -rf "$tmp"
  exit "$st"
}
trap cleanup EXIT

ssh-keygen -q -t ed25519 -N '' -f "$tmp/host_ed25519"
# A second host key type on the first server, for the host key preference test.
ssh-keygen -q -t ecdsa -b 256 -N '' -f "$tmp/host_ecdsa"
ssh-keygen -q -t ed25519 -N '' -f "$tmp/user_ed25519"
cp "$tmp/user_ed25519.pub" "$tmp/authorized_keys"
chmod 600 "$tmp/authorized_keys"
# Two servers: the second has its own host key and stands in for a host reached
# through the first as a jump host.
ssh-keygen -q -t ed25519 -N '' -f "$tmp/host2_ed25519"
write_config() {  # <name> <port> <host key> [<more host keys>...]
  cat > "$tmp/$1_config" <<CFG
Port $2
ListenAddress 127.0.0.1
$(for k in "${@:3}"; do echo "HostKey $k"; done)
AuthorizedKeysFile $tmp/authorized_keys
PidFile $tmp/$1.pid
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM no
StrictModes no
PermitTTY yes
Subsystem sftp internal-sftp
AllowTcpForwarding yes
${sudo_env:-}
CFG
}
# `exec --sudo` (milestone 13): on macOS the sessions find a stand-in `sudo` first on
# their PATH, which behaves like sudo -S -p for the password FLINT_E2E_SUDO_PW (the
# e2e user's password in the Linux image, where the real sudo runs). It answers
# "not in the sudoers file" when the file not-a-sudoer exists next to it.
if [[ "$(uname -s)" == Darwin ]]; then
  mkdir -p "$tmp/fakebin"
  cat > "$tmp/fakebin/sudo" <<'SUDO'
#!/bin/bash
prompt="Password:"
while [[ $# -gt 0 ]]; do
  case "$1" in
    -S|-k) shift ;;
    -p) prompt="$2"; shift 2 ;;
    --) shift; break ;;
    *) break ;;
  esac
done
here="$(cd "$(dirname "$0")" && pwd)"
if [[ -f "$here/not-a-sudoer" ]]; then
  printf '%s' "$prompt" >&2
  IFS= read -r pw
  echo "$USER is not in the sudoers file.  This incident will be reported." >&2
  exit 1
fi
if [[ ! -f "$here/no-password" ]]; then
  for attempt in 1 2 3; do
    printf '%s' "$prompt" >&2
    if ! IFS= read -r pw; then echo "sudo: no password was provided" >&2; exit 1; fi
    [[ "$pw" == "flint-e2e-login-pw" ]] && break
    echo "Sorry, try again." >&2
    [[ $attempt == 3 ]] && { echo "sudo: 3 incorrect password attempts" >&2; exit 1; }
  done
fi
export FAKE_SUDO_ROOT=1
exec "$@"
SUDO
  chmod 755 "$tmp/fakebin/sudo"
  export FLINT_FAKE_SUDO_DIR="$tmp/fakebin"
  sudo_env="SetEnv PATH=$tmp/fakebin:/usr/bin:/bin:/usr/sbin:/sbin"
fi
write_config sshd "$port" "$tmp/host_ed25519" "$tmp/host_ecdsa"
write_config sshd2 "$port2" "$tmp/host2_ed25519"

for name in sshd sshd2; do
  "$sshd_bin" -f "$tmp/${name}_config" -E "$tmp/$name.log"
  for _ in $(seq 1 50); do [[ -s "$tmp/$name.pid" ]] && break; sleep 0.1; done
  [[ -s "$tmp/$name.pid" ]] || { echo "test.sh: $name did not start" >&2; cat "$tmp/$name.log" >&2; exit 1; }
done

# A throwaway agent holding the user key, for the agent auth tests.
eval "$(ssh-agent -s -a "$tmp/agent.sock")" >/dev/null
ssh-add -q "$tmp/user_ed25519" 2>/dev/null
export FLINT_TEST_AGENT=1

# FreeRDP's sample server, for the RDP adapter's tests (milestone 30): loopback only
# by its firewall-free port, a throwaway self-signed certificate, any user. Skipped
# (the tests pass without it) where FreeRDP ships no sample server.
rdp_port="${FLINT_TEST_RDP_PORT:-33891}"
# MSYS2 (Windows) rewrites an argument that starts with "/" into a Windows path for a
# native program: `-subj /CN=…` would reach openssl as `C:/msys64/CN=…`. Elsewhere the
# variable means nothing.
self_signed_cert() { MSYS2_ARG_CONV_EXCL='/CN=' openssl req -x509 "$@"; }
if command -v sfreerdp-server >/dev/null; then
  self_signed_cert -newkey rsa:2048 -nodes -keyout "$tmp/rdp.key" -out "$tmp/rdp.crt" -days 2 -subj "/CN=flint-test" 2>/dev/null
  # FreeRDP 3.15's sample server closes every session unless a test_icon.* sits in its
  # working folder (the Linux image installs one; Homebrew's 3.33 needs none).
  icons="$(dirname "$(command -v sfreerdp-server)")/../share/sfreerdp-server"
  [[ -d "$icons" ]] && cp "$icons"/test_icon.* "$tmp"/ 2>/dev/null || true
  (cd "$tmp" && WLOG_LEVEL=OFF exec sfreerdp-server --cert="$tmp/rdp.crt" --key="$tmp/rdp.key" --port="$rdp_port" >"$tmp/rdp.log" 2>&1) &
  rdp_pid=$!
  for _ in $(seq 1 50); do (exec 3<>"/dev/tcp/127.0.0.1/$rdp_port") 2>/dev/null && break; sleep 0.1; done
  export FLINT_RDP_SAMPLE_PORT="$rdp_port"
fi

# Flint's own RDP test server (milestone 31): the clipboard, the keys sent, a drop.
# Skipped (the tests pass without it) where FreeRDP's server library is missing.
clip_port="${FLINT_TEST_RDP_CLIP_PORT:-33893}"
clip_ctl="${FLINT_TEST_RDP_CLIP_CONTROL:-33894}"
if clip_bin="$("$root/scripts/rdp-testserver.sh")"; then
  [[ -f "$tmp/rdp.crt" ]] || self_signed_cert -newkey rsa:2048 -nodes -keyout "$tmp/rdp.key" -out "$tmp/rdp.crt" -days 2 -subj "/CN=flint-test" 2>/dev/null
  "$clip_bin" --port="$clip_port" --control="$clip_ctl" --cert="$tmp/rdp.crt" --key="$tmp/rdp.key" >"$tmp/rdp-clip.log" 2>&1 &
  clip_pid=$!
  for _ in $(seq 1 50); do (exec 3<>"/dev/tcp/127.0.0.1/$clip_port") 2>/dev/null && break; sleep 0.1; done
  export FLINT_RDP_CLIP_PORT="$clip_port" FLINT_RDP_CLIP_CONTROL="$clip_ctl"
fi

# flint-vault-server on loopback (milestone 43), for the remote vault adapter's tests:
# its own data folder and token, killed on exit.
vault_port="${FLINT_TEST_VAULT_PORT:-38787}"
(cd "$root" && source scripts/env.sh >/dev/null && cfire build flint-vault-server >/dev/null)
vault_token="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
mkdir -p "$tmp/vault-data"
# Run from a copy: a `cfire build` while the suites run (cli-e2e builds every target)
# must be able to rewrite build/, and Windows will not replace a running .exe.
vault_bin="$tmp/flint-vault-server"
[[ -f "$root/build/flint-vault-server.exe" ]] && vault_bin="$vault_bin.exe"
cp "$root/build/$(basename "$vault_bin")" "$vault_bin"
FLINT_VAULT_TOKEN="$vault_token" FLINT_VAULT_DATA="$tmp/vault-data" FLINT_VAULT_LISTEN="127.0.0.1:$vault_port" \
  "$vault_bin" >"$tmp/vault-server.log" 2>&1 &
vault_pid=$!
for _ in $(seq 1 50); do (exec 3<>"/dev/tcp/127.0.0.1/$vault_port") 2>/dev/null && break; sleep 0.1; done
export FLINT_TEST_VAULT_URL="http://127.0.0.1:$vault_port" FLINT_TEST_VAULT_TOKEN="$vault_token" FLINT_TEST_VAULT_DATA="$tmp/vault-data"

export FLINT_TEST_SSH_PORT="$port"
export FLINT_TEST_SSH_PORT2="$port2"
export FLINT_TEST_SSH_KEY="$tmp/user_ed25519"
export USER="${USER:-$(id -un)}"

cd "$root"
. "$root/scripts/env.sh"
# Windows (MSYS2): the tests' fixed /tmp would be C:\tmp for a native test binary, a
# folder of the system's; they write under this run's temp folder instead.
case "$(uname -s)" in
  MINGW*|MSYS*) export FLINT_TEST_TMP="$(cygpath -m "${TMPDIR:-/tmp}")" ;;
esac
# FLINT_TEST_CMD runs one command against the sshd instead of the cfire suites.
if [[ -n "${FLINT_TEST_CMD:-}" ]]; then
  bash -c "$FLINT_TEST_CMD"
  exit $?
fi
# Linux, with gdb: a suite that dies by a signal leaves every thread's backtrace in this
# log, since cfire's test runtime exits from its own handler with no core (CF-167,
# scripts/linux/crash-bt.c; ROADMAP §5, the RDP suite's crash). Not a rerun: the
# backtrace is the crash's own.
crash_bt=()
if [[ "$(uname -s)" == Linux ]] && command -v gdb >/dev/null; then
  cc_bin="$(command -v clang || command -v cc || true)"
  mkdir -p "$tmp/crash"
  if [[ -n "$cc_bin" ]] && "$cc_bin" -shared -fPIC -O2 -o "$tmp/crash-bt.so" "$root/scripts/linux/crash-bt.c" -ldl 2>"$tmp/crash-bt.log"; then
    crash_bt=(env LD_PRELOAD="$tmp/crash-bt.so" FLINT_CRASH_BT_DIR="$tmp/crash")
  else
    echo "test.sh: no crash backtraces (crash-bt.c did not build):" >&2
    cat "$tmp/crash-bt.log" >&2 || true
  fi
fi
status=0
# Prints every backtrace a crashed process left in <dir>, naming <suite>.
print_crashes() {  # <dir> <suite>
  local f
  for f in "$1"/bt-*.txt; do
    [[ -f "$f" ]] || continue
    echo "test.sh: a process of $2 died by a signal; every thread's backtrace:" >&2
    cat "$f" >&2
    rm -f "$f"
  done
}
# --release: cfire 0.12 builds tests at -O0 by default, and the password estimator's fuzz
# test alone then takes 30 s in every suite (CF-163). The test mode's UB traps stay on.
# --backend=cpp: Flint ships through cfire's C++ backend (every binary imports C++), but
# since v0.15 a test file with no C++ in reach is compiled by the Flat-C11 one, which has
# bugs of its own (CF-257, CF-259, CF-260): the suites test the code that ships (D-217).
# --timeout: since cfire 0.14 a test file's binary is stopped after 30 s, with every
# thread's backtrace. Flint's slowest files pass that on the Windows VM (SQLCipher's fsync,
# the SSH keepalive's interval), not on a hung test: each file gets FLINT_TEST_TIMEOUT
# seconds (default 300, D-213), and a hang still ends with its backtrace.
test_timeout="${FLINT_TEST_TIMEOUT:-300}"
if [[ "$jobs" == 1 ]]; then
  for t in "${targets[@]}"; do
    ${crash_bt[@]+"${crash_bt[@]}"} cfire test --release --backend=cpp --timeout "$test_timeout" "$t" || status=1
    print_crashes "$tmp/crash" "$t"
  done
else
  # The suites as cfire finds them: one per folder and package, in a folder with a
  # *_test.cf file, a test block or a doc-test. Given a suite's file, `cfire test` runs
  # that package's suite alone (a folder would walk its sub-folders: src/application
  # holds application/vaultserver's suite too).
  suites=()
  # A suite is a folder, or a suite's file inside a folder that holds other suites.
  suite_dir() { if [[ -d "$1" ]]; then echo "${1%/}"; else dirname "$1"; fi; }
  for t in "${targets[@]}"; do
    if [[ -f "$t" ]]; then suites+=("$t"); continue; fi
    while IFS= read -r d; do
      f="$( (ls "$d"/*_test.cf 2>/dev/null || true) | head -1)"
      [[ -n "$f" ]] || f="$(grep -l -E '^test "|```cf' "$d"/*.cf | head -1)"
      # A folder given twice (src/application and src/application/vaultserver) runs once.
      dup=0
      for k in ${suites[@]+"${suites[@]}"}; do [[ "$(suite_dir "$k")" == "$d" ]] && dup=1; done
      # A folder with no suite under it is passed as the folder, as `-j 1` and the other
      # scripts do: on Windows (seen when a suite was one unit there) cfire keeps one binary
      # per target, and a file and its folder would evict each other's (the VM: a run
      # after the other form compiled again, 144 → 250 s). Only a folder holding another
      # suite (src/application) is passed as its file.
      if ! find "$d" -mindepth 2 -name '*_test.cf' -not -path '*/.cfire/*' | grep -q .; then f="$d"; fi
      [[ $dup == 0 ]] && suites+=("$f")
    done < <(
      { find "$t" -name '*_test.cf' -not -path '*/.cfire/*'
        grep -rlE --include='*.cf' --exclude-dir=.cfire '^test "|```cf' "$t" || true; } \
        | xargs -n1 dirname | sort -u)
  done
  is_serial() { local s; for s in $serial_suites; do [[ "$(suite_dir "$1")" == "${s%/}" ]] && return 0; done; return 1; }
  pool=(); queue=()
  for s in "${suites[@]}"; do if is_serial "$s"; then queue+=("$s"); else pool+=("$s"); fi; done
  n=${#suites[@]}
  mkdir -p "$tmp/suites"
  # run_suite <index> <file>: one suite, its output and status in $tmp/suites/<index>.*,
  # its crash backtraces in its own folder (two suites at once would mix them).
  run_suite() {
    local i=$1 f=$2 out="$tmp/suites/$1" t0=$SECONDS rc=0 pre=()
    mkdir -p "$out.crash"
    # env's later assignment wins: this suite's folder over crash_bt's shared one.
    [[ ${#crash_bt[@]} -gt 0 ]] && pre=("${crash_bt[@]}" FLINT_CRASH_BT_DIR="$out.crash")
    ${pre[@]+"${pre[@]}"} cfire test --release --backend=cpp --timeout "$test_timeout" "$f" >"$out.log" 2>&1 || rc=$?
    echo "$rc $((SECONDS - t0))" >"$out.status"
  }
  report_suite() {  # <index> <file>
    local i=$1 rc secs
    read -r rc secs <"$tmp/suites/$i.status"
    echo "==> Suite $((i + 1))/$n: $2 (${secs} s, $([[ $rc == 0 ]] && echo pass || echo "exit $rc"))"
    cat "$tmp/suites/$i.log"
    print_crashes "$tmp/suites/$i.crash" "$(suite_dir "$2")"
    [[ $rc == 0 ]] || failed_suites=$((failed_suites + 1))
  }
  failed_suites=0
  names=""
  for s in ${queue[@]+"${queue[@]}"}; do names+=" $(suite_dir "$s")"; done
  echo "test.sh: ${#pool[@]} suites $jobs at a time, then the timed ones $serial_jobs at a time:$names"
  # A pool without `wait -n` (macOS's bash is 3.2): start up to <jobs>, then poll.
  idx_of() { local i; for i in "${!suites[@]}"; do [[ "${suites[$i]}" == "$1" ]] && { echo "$i"; return; }; done; }
  run_pool() {  # <jobs> <suite files...>: runs them, then prints each in cfire's order
    local max=$1 s p; shift
    local running=() live
    for s in "$@"; do
      while :; do
        live=()
        for p in ${running[@]+"${running[@]}"}; do kill -0 "$p" 2>/dev/null && live+=("$p"); done
        running=(${live[@]+"${live[@]}"})
        [[ ${#running[@]} -lt $max ]] && break
        sleep 0.2
      done
      run_suite "$(idx_of "$s")" "$s" &
      running+=("$!")
    done
    # The pool's own processes only: a bare `wait` would wait for the test servers too.
    for p in ${running[@]+"${running[@]}"}; do wait "$p" || true; done
    for s in "$@"; do report_suite "$(idx_of "$s")" "$s"; done
  }
  # CFIRE-UPSTREAM: CF-245. Every suite writes its shard objects to the workspace's one
  # .cfire/obj, and each link that succeeds prunes the objects no manifest names, older
  # than 60 s; a suite names its own only after it links, so with a cold cache one suite
  # deleted another's before its link (cfire/INTERNAL-BACKEND-ERROR, milestone 100). While
  # the suites run, a manifest of ours names every object there, rewritten every 2 s; it
  # goes at the end, and the next build prunes as before.
  pin_dir="$root/.cfire/obj/.manifests"
  pin_file="$pin_dir/m_flint_test_sh_pin.txt"
  pin_objects() {
    while :; do
      # `|| true`: under set -e a folder deleted mid-run would end the loop.
      { mkdir -p "$pin_dir" &&
        (cd "$root/.cfire/obj" && find . -maxdepth 1 -name '*.o' ! -name '*.tmp.*' | sed 's|^\./||') >"$pin_file.tmp" &&
        mv -f "$pin_file.tmp" "$pin_file"; } 2>/dev/null || true
      sleep 2
    done
  }
  pin_objects &
  pin_pid=$!
  [[ ${#pool[@]} -gt 0 ]] && run_pool "$jobs" "${pool[@]}"
  [[ ${#queue[@]} -gt 0 ]] && run_pool "$serial_jobs" "${queue[@]}"
  kill "$pin_pid" 2>/dev/null; wait "$pin_pid" 2>/dev/null || true
  rm -f "$pin_file" "$pin_file.tmp"
  pin_pid=""
  if [[ $failed_suites == 0 ]]; then
    echo "✓ All $n test suite(s) passed"
  else
    echo "✗ $failed_suites of $n test suite(s) failed" >&2
    status=1
  fi
fi
# The release script and cliff.toml (milestone 32), with the whole run only.
if [[ $whole_run == 1 ]]; then
  "$root/scripts/release-test.sh" || status=1
  # The core's message ids against the page's catalogs (milestone 69).
  "$root/scripts/i18n-missing.sh" || status=1
fi
exit "$status"
