#!/usr/bin/env bash
# Serves the mobile app's page (src/drivers/mobile/ui) on localhost for a browser.
#
#   scripts/mobile/serve.sh [port]      # default 8790 → http://127.0.0.1:8790/dev.html
#
# A server, not file://: ES modules and the icon sprite's fetch need http. Bound to
# 127.0.0.1 only. ui/assets is a link to docs/mobile/design/assets (DM-003).
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
port="${1:-8790}"
echo "Flint mobile: http://127.0.0.1:$port/dev.html"
exec python3 -m http.server "$port" --bind 127.0.0.1 --directory "$root/src/drivers/mobile/ui"
