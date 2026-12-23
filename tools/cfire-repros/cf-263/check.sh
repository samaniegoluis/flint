#!/usr/bin/env bash
# CF-263 (Windows only): fixed (BUILT) when a Flat-C11 program's println("a") is 2 bytes, not 3.
cd "$(dirname "$0")" && rm -rf .cfire
case "$(uname -s)" in MINGW*|MSYS*|CLANG*) ;; *) echo "SKIP: Windows only"; exit 0 ;; esac
out="$(cfire build --backend=c -o repro.exe main.cf 2>&1)" || { grep -m1 error <<<"$out"; exit 0; }
n="$(./repro.exe | wc -c | tr -d ' ')"; rm -f repro.exe
if [[ "$n" == 2 ]]; then echo "BUILT: binary stdout"; else echo "error: println(\"a\") wrote $n bytes"; fi
