#!/usr/bin/env bash
# CF-260: fixed (BUILT) when a file that uses core:net and core:net/http builds and passes as one unit;
# open while clang says "conflicting types for 'cfire_net_listen_tcp_addr'".
cd "$(dirname "$0")" && rm -rf .cfire
out="$(cfire test --no-cache --backend=cpp --no-shard . 2>&1)"
if grep -q 'PASS (' <<<"$out"; then echo "BUILT: one unit"; else grep -m1 'error' <<<"$out"; fi
