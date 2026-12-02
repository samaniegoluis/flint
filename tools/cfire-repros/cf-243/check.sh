#!/usr/bin/env bash
# CF-243: fixed when the program builds and prints `no 42`; open while the closure
# `refuse` inside package lib is taken for main's `refuse` (cfire/TYPE-MISMATCH).
cd "$(dirname "$0")"
{ cfire build 2>&1 && ./out/x; } | grep -E '^no 42$|cfire/TYPE-MISMATCH' | head -1
