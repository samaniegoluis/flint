# Sourced by windows/bin/env.sh: compiles Flint's application manifest (a UTF-8 ANSI
# code page, CF-246) into build/windows/flint-utf8.o, which the flint-utf8 pkg-config
# file links into every executable and every `cfire test` binary. Again only when the
# manifest or its .rc changed.
_m="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
_o="$_m/../../build/windows/flint-utf8.o"
if [[ ! -f "$_o" || "$_m/flint-utf8.manifest" -nt "$_o" || "$_m/flint-utf8.rc" -nt "$_o" ]]; then
  mkdir -p "$(dirname "$_o")"
  (cd "$_m" && llvm-windres flint-utf8.rc -O coff -o "$_o") \
    || echo "windows/manifest/build.sh: llvm-windres failed; Flint's executables will not link" >&2
fi
unset _m _o
