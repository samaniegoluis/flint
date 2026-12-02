#!/usr/bin/env bash
# Builds and tests Flint on Linux inside Docker (see scripts/linux/Dockerfile).
# Copies the working tree into the container, so nothing is written back.
# scripts/linux/root.sh starts the password sshds, then scripts/linux/inside.sh runs
# the build and every check as the unprivileged `flint` user.
#
#   scripts/linux-check.sh                                          # everything
#   FLINT_LINUX_STEPS=serve scripts/linux-check.sh                  # the build, then serve-e2e only
#   FLINT_LINUX_STEPS=cli FLINT_CLI_E2E_ONLY=tunnels scripts/linux-check.sh   # one cli-e2e section (milestone 89)
#   FLINT_LINUX_STEPS=tests FLINT_LINUX_SUITES=src/adapters/ssh scripts/linux-check.sh
#   FLINT_LINUX_STEPS=tests FLINT_TEST_JOBS=1 scripts/linux-check.sh   # the suites one at a time (milestone 84)
#   FLINT_LINUX_STEPS=gui FLINT_LINUX_REPEAT="rdp 10" scripts/linux-check.sh   # rule 9
#
# Steps: tests, cli, gui, serve, server, sync (comma-separated); repros only when named. Run them all before closing a milestone.
#
# cfire's build caches persist between runs in the Docker volume flint-linux-cache
# (the working tree with its .cfire/ and build/ folders, and CFIRE_CACHE_DIR; see
# inside.sh), so a run compiles only what changed. FLINT_LINUX_COLD=1 deletes the
# volume first, for a run from nothing. One run at a time: two would share the volume.
# serve-e2e's app log and output stay there after the run:
#   docker run --rm -v flint-linux-cache:/c --entrypoint ls flint-linux-check /c/keep/serve
#   docker run --rm -v flint-linux-cache:/c --entrypoint cat flint-linux-check /c/keep/serve/app.log
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
. "$root/scripts/check-lock.sh" && flint_check_lock  # one check run at a time (D-176)
image="flint-linux-check"

# The container has no Node: the page is built here and copied in with the tree.
(cd "$root/ui" && { [[ -d node_modules ]] || npm ci --no-audit --no-fund; } && npm run build)
# --load: a buildx builder on the docker-container driver would keep the image in its
# cache, and the run below would not find it.
docker build --load -t "$image" -f "$root/scripts/linux/Dockerfile" "$root/scripts/linux"
# The RDP adapter's live tests run when the test host is given (milestone 28):
#   sec with FLINT_RDP_TEST_HOST FLINT_RDP_TEST_USER FLINT_RDP_TEST_PASSWORD -- scripts/linux-check.sh
# The RDP adapter's quiet-network test drops packets with iptables (milestone 31):
#   FLINT_RDP_BLACKHOLE=1 FLINT_LINUX_STEPS=tests FLINT_LINUX_SUITES=src/adapters/rdp scripts/linux-check.sh
volume="flint-linux-cache"
if [[ "${FLINT_LINUX_COLD:-}" == 1 ]]; then
  docker volume rm "$volume" >/dev/null 2>&1 || true
fi
caps=()
[[ "${FLINT_RDP_BLACKHOLE:-}" == 1 ]] && caps=(--cap-add NET_ADMIN)
docker run --rm --user root ${caps[@]+"${caps[@]}"} -e FLINT_E2E_VIM -e FLINT_E2E_ONLY -e FLINT_CLI_E2E_ONLY -e FLINT_SYNC_E2E_ONLY -e FLINT_TEST_JOBS -e FLINT_TEST_SERIAL_JOBS -e FLINT_LINUX_REPEAT -e FLINT_LINUX_STEPS -e FLINT_LINUX_SUITES -e FLINT_RDP_BLACKHOLE -e FLINT_RDP_TEST_HOST -e FLINT_RDP_TEST_USER -e FLINT_RDP_TEST_PASSWORD -v "$root:/src:ro" -v "$volume:/home/flint/cache" "$image" bash /src/scripts/linux/root.sh
