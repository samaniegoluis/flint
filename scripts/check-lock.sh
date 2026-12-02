# One check run at a time on this machine (D-176). Sourced, not run:
#
#   . "$root/scripts/check-lock.sh" && flint_check_lock
#
# Taken by scripts/test.sh (and so by cli-e2e, serve-e2e, gui-e2e, check-times and repeat,
# which run through it), server-e2e, sync-e2e and linux-check. The lock is a folder in the
# home directory, shared by every worktree, holding the pid and what took it. There is no
# release step: the lock is free once its pid is gone, so a killed run never leaves it
# held. A run started by a run that holds it (FLINT_CHECK_LOCK_HELD) does not take it
# again. A second session waits and says every 30 s who holds it.
#
#   FLINT_CHECK_LOCK=0                    no lock (a person who knows the other run is idle)
#   FLINT_CHECK_LOCK_DIR=<folder>         another lock (the self-test)
#   FLINT_CHECK_LOCK_WAIT=<s>             give up after s seconds, exit 75 (default: wait)
#   scripts/check-lock.sh --status        who holds it, if anyone
flint_check_lock() {
  [[ "${FLINT_CHECK_LOCK:-1}" == 0 ]] && return 0
  [[ -n "${FLINT_CHECK_LOCK_HELD:-}" ]] && return 0
  local dir="${FLINT_CHECK_LOCK_DIR:-$HOME/.flint-checks.lock}"
  local what="${1:-$(basename "$0")}"
  local waited=0 said=-30 limit="${FLINT_CHECK_LOCK_WAIT:-}"
  while :; do
    if mkdir "$dir" 2>/dev/null; then
      printf '%s\n%s\n%s\n%s\n' "$$" "$what" "$PWD" "$(date '+%F %T')" > "$dir/owner"
      export FLINT_CHECK_LOCK_HELD="$$"
      # One disk line per run (D-176): checks fill the disk quietly.
      local gb; gb="$(df -Pk "$HOME" 2>/dev/null | awk 'NR==2 {printf "%d", $4/1048576}')"
      if [[ -n "$gb" ]]; then
        if (( gb < 30 )); then echo "disk: ${gb} GB free: low, see scripts/disk-clean.sh" >&2
        else echo "disk: ${gb} GB free" >&2; fi
      fi
      return 0
    fi
    local pid=""
    [[ -f "$dir/owner" ]] && pid="$(head -1 "$dir/owner" 2>/dev/null)"
    if [[ -n "$pid" ]] && ! kill -0 "$pid" 2>/dev/null; then
      # Its run is gone: move the stale lock aside (one waiter wins the mv), then retry.
      mv "$dir" "$dir.stale.$$" 2>/dev/null && rm -rf "$dir.stale.$$"
      continue
    fi
    if [[ -z "$pid" ]] && (( waited >= 5 )); then
      # A folder with no owner file for 5 s: a run killed between its mkdir and its write.
      mv "$dir" "$dir.stale.$$" 2>/dev/null && rm -rf "$dir.stale.$$"
      continue
    fi
    if (( waited - said >= 30 )); then
      echo "check-lock: waiting for another check run: $(tr '\n' ' ' < "$dir/owner" 2>/dev/null)(FLINT_CHECK_LOCK=0 to skip)" >&2
      said=$waited
    fi
    if [[ -n "$limit" ]] && (( waited >= limit )); then
      echo "check-lock: still held after ${limit} s, giving up" >&2
      exit 75
    fi
    sleep 1
    waited=$((waited + 1))
  done
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  dir="${FLINT_CHECK_LOCK_DIR:-$HOME/.flint-checks.lock}"
  case "${1:-}" in
    --status)
      if [[ -f "$dir/owner" ]] && kill -0 "$(head -1 "$dir/owner")" 2>/dev/null; then
        echo "held: $(tr '\n' ' ' < "$dir/owner")"
      else
        echo "free"
      fi ;;
    --self-test)
      # A held lock makes a second run wait and give up (75); a run it starts does not
      # wait; the lock is free once its pid is gone; FLINT_CHECK_LOCK=0 skips it.
      t="$(mktemp -d)"; export FLINT_CHECK_LOCK_DIR="$t/lock"; me="${BASH_SOURCE[0]}"; fail=0
      ok() { echo "ok   $1"; }; bad() { echo "FAIL $1"; fail=1; }
      bash -c ". '$me' && flint_check_lock holder && sleep 4" & holder=$!
      for _ in 1 2 3 4 5 6 7 8 9 10; do [[ -f "$t/lock/owner" ]] && break; sleep 0.2; done
      FLINT_CHECK_LOCK_WAIT=1 bash -c ". '$me' && flint_check_lock second" 2>/dev/null
      [[ $? == 75 ]] && ok "a second run waits, then gives up with 75" || bad "a second run did not give up with 75"
      FLINT_CHECK_LOCK=0 bash -c ". '$me' && flint_check_lock" && ok "FLINT_CHECK_LOCK=0 skips it" || bad "FLINT_CHECK_LOCK=0"
      wait "$holder"
      out="$(bash -c ". '$me' && flint_check_lock outer && FLINT_CHECK_LOCK_WAIT=1 bash -c \". '$me' && flint_check_lock inner && echo nested\"" 2>/dev/null)"
      [[ "$out" == nested ]] && ok "a stale lock is taken, and a run it starts does not wait" || bad "stale or nested: $out"
      rm -rf "$t"; exit $fail ;;
    *) echo "usage: scripts/check-lock.sh --status | --self-test   (source it to take the lock)" >&2; exit 2 ;;
  esac
fi
