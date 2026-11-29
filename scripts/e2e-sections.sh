# Named sections for scripts/cli-e2e.sh and scripts/sync-e2e.sh (milestone 89), sourced
# by each. The script defines `section_needs <name>` (the sections that one needs, so it
# can run alone) and then:
#
#   sections_init <script> "<every name, in order>" "<the chosen names>" ["<always>"]
#   if section <name> "<title>"; then … fi    # runs when chosen, or needed by one chosen
#   sections_end                              # every section's seconds, on one line
#
# No names chosen runs every section. `__list__` prints the names and exits 0; an unknown
# name exits 2. The "always" sections run in every choice (a check over the whole run's
# output). A section runs in the script's order, whatever order it was chosen in, and
# prints "-- <name>: <seconds> s" when it ends. An empty title prints no "==" line (the
# section prints its own).

sections_init() {
  _sec_script="$1" _sec_all=" $2 " _sec_want=" " _sec_times="" _sec_cur="" _sec_t0=""
  local only="$3" n
  if [[ "$only" == __list__ ]]; then echo "$_sec_script sections: $2"; exit 0; fi
  if [[ -z "$only" ]]; then
    _sec_want="$_sec_all"
    return 0
  fi
  for n in ${only//,/ }; do
    [[ "$_sec_all" == *" $n "* ]] || { echo "$_sec_script: the sections are $2, not '$n'" >&2; exit 2; }
    _sec_add "$n"
  done
  for n in ${4:-}; do _sec_add "$n"; done
  local run=""
  for n in $2; do [[ "$_sec_want" == *" $n "* ]] && run="$run $n"; done
  echo "$_sec_script: sections$run (chosen: $only)"
}

# A section and, before it, what it needs.
_sec_add() {
  [[ "$_sec_want" == *" $1 "* ]] && return 0
  local d
  for d in $(section_needs "$1"); do _sec_add "$d"; done
  _sec_want="$_sec_want$1 "
}

_sec_now() { python3 -I -c 'import time; print(f"{time.time():.1f}")'; }

_sec_close() {
  [[ -n "$_sec_cur" ]] || return 0
  local s
  s="$(python3 -I -c 'import sys; print(f"{float(sys.argv[2]) - float(sys.argv[1]):.1f}")' "$_sec_t0" "$(_sec_now)")"
  echo "-- $_sec_cur: $s s"
  _sec_times="$_sec_times $_sec_cur=$s"
  _sec_cur=""
}

section() {
  _sec_close
  [[ "$_sec_want" == *" $1 "* ]] || return 1
  _sec_cur="$1"
  _sec_t0="$(_sec_now)"
  [[ -z "$2" ]] || echo "== $2"
  return 0
}

sections_end() {
  _sec_close
  echo "$_sec_script sections:$_sec_times"
}
