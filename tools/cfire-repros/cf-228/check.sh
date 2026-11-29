#!/usr/bin/env bash
# CF-228: Windows only. Fixed when the sharded build passes (PASS); open when <commctrl.h>
# fails ("expected ';' after top level declarator", NEAR undefined).
set -uo pipefail
cd "$(dirname "$0")" && rm -rf .cfire kc/.cfire dom/.cfire
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) ;; *) echo "SKIP: Windows only"; exit 0 ;; esac
export PKG_CONFIG_PATH="$PWD${PKG_CONFIG_PATH:+:$PKG_CONFIG_PATH}"
out="$("${CFIRE_EXE:-cfire}" test . 2>&1)"
grep -m1 -E "commctrl.h.*error|PASS \(|FAIL" <<<"$out" || grep -m2 "error" <<<"$out"
