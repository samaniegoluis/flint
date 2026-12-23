#!/usr/bin/env bash
# CF-272: how many times one build reads the header both executables import: once
# (SHARED), or once for each (error). A clang++ put first on PATH counts the dumps.
src="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R "$src/build.cf" "$src/one" "$src/two" "$src/native" "$src/extra" "$tmp/"
mkdir "$tmp/bin"
for name in clang clang++; do
  real="$(command -v $name)" || continue
  printf '#!/bin/sh\ncase "$*" in *-ast-dump=json*) echo x >>"%s/dumps";; esac\nexec "%s" "$@"\n' "$tmp" "$real" >"$tmp/bin/$name"
  chmod +x "$tmp/bin/$name"
done
cd "$tmp" || exit 1
PATH="$tmp/bin:$PATH" CXX="$tmp/bin/clang++" CFIRE_CACHE_DIR="$tmp/cache" cfire build --backend=cpp >build.log 2>&1 || { grep -m1 -E 'cfire/[A-Z-]+|error' build.log; exit 1; }
n="$(wc -l <dumps 2>/dev/null | tr -d ' ')"
case "${n:-0}" in
  0) echo "error: no header dump seen; the check no longer measures anything" ;;
  1) echo SHARED ;;
  *) echo "error: the header was read $n times" ;;
esac
