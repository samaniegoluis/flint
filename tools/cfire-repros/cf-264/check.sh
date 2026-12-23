#!/usr/bin/env bash
# CF-264 (macOS only): fixed (BUILT) when a program importing ext:webui is Objective-C++.
cd "$(dirname "$0")" && rm -rf .cfire
[[ "$(uname -s)" == Darwin ]] || { echo "SKIP: macOS only"; exit 0; }
out="$(cfire build -o repro.bin main.cf 2>&1)" || { grep -m1 error <<<"$out"; exit 0; }
said="$(./repro.bin)"; rm -rf repro.bin repro.bin.app
if [[ "$said" == objc ]]; then echo "BUILT: Objective-C++"; else echo "error: compiled as $said"; fi
