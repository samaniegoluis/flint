#!/usr/bin/env bash
# CF-221: fixed when a second `cfire test --no-cache` reuses the binary it linked the first
# time (REUSED); RELINKED when the binary is made again. `--no-shard --release` is the
# case that has only the binary cache (CF-207's Windows shim). Watched through the user
# cache's `bin/`: a fresh CFIRE_CACHE_DIR, then whether the second run puts a new file there
# (a new inode; a hit only renews the mtime).
# (Sharded, a `--no-cache` run reads that cache but does not fill it, v0.13.3.)
set -uo pipefail
cd "$(dirname "$0")" && rm -rf .cfire
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
export CFIRE_CACHE_DIR="$tmp/cache"
cfire test --release --no-shard --no-cache . 2>&1 | grep -E 'PASS \(|FAIL'
bins() { find "$tmp/cache" -path '*/bin/*' -name '*.bin' -exec ls -i {} + 2>/dev/null | awk '{print $1}' | sort; }
before="$(bins)"
cfire test --release --no-shard --no-cache . >/dev/null 2>&1
after="$(bins)"
[[ -n "$before" && "$before" == "$after" ]] && echo "REUSED: no binary made again" || echo "RELINKED: the second run linked again (bin cache: ${before:-none} -> ${after:-none})"
