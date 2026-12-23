#!/usr/bin/env bash
# CF-198: where `cfire fix` puts the `try` of a forwarded result: before the call
# (INPLACE) or at its parenthesis (error: `gtry (n)`). It works on a copy.
cd "$(dirname "$0")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp main.cf "$tmp/main.cf"
cfire fix --only cfire/UNHANDLED-RESULT "$tmp/main.cf" >/dev/null 2>&1
if grep -q 'return try g(n)' "$tmp/main.cf"; then echo "INPLACE"; else echo "error: $(grep 'try' "$tmp/main.cf" | head -1)"; fi
