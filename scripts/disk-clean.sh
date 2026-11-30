#!/usr/bin/env bash
# What the checks leave on the Mac's disk, and its cleanup (D-175, D-176; the review of
# 2026-11-30 in docs/checks-proposal.md). A dry run by default: it prints what it would
# remove and the disk's state; --apply removes it. Everything it removes is a cache that a
# later build or run makes again.
#
#   scripts/disk-clean.sh            # what it would remove
#   scripts/disk-clean.sh --apply    # remove it
#
# What it removes:
#   - cfire objects (`*.o` under any .cfire/) unused for 14 days, in this checkout and in
#     every worktree of this repository; the per-suite `src/**/.cfire/obj` folders cfire
#     stopped using at v0.13.1 (objects live in the workspace's .cfire/obj since);
#   - Docker: images of flint-vault-server but the newest, `flint-linux-check` and its
#     volume `flint-linux-cache` (Docker is no check, D-175), the build cache above 4 GB;
#   - iOS simulators Xcode marks unavailable; Xcode DerivedData unused for 14 days;
#   - test temp folders (`$TMPDIR/flint-*`) older than a day.
# It never touches a vault, ~/.flint*, cfire's user cache (~/Library/Caches/cfire: what
# makes a cold build a minute), the package images and their caches, or a booted simulator.
set -uo pipefail
apply=0
[[ "${1:-}" == --apply ]] && apply=1
root="$(cd "$(dirname "$0")/.." && pwd)"
say() { echo "disk-clean: $*"; }
run() { if [[ $apply == 1 ]]; then "$@"; else say "would run: $*"; fi; }
free() { df -h / | awk 'NR==2 {print $4 " free of " $2}'; }
say "before: $(free)"

# cfire's objects, here and in the repository's other worktrees.
while IFS= read -r wt; do
  [[ -d "$wt" ]] || continue
  n=$(find "$wt" -path '*/.cfire/*' -name '*.o' -mtime +14 2>/dev/null | wc -l | tr -d ' ')
  legacy=$(find "$wt/src" -path '*/.cfire/obj' -type d -prune 2>/dev/null)
  say "$wt: $n object(s) unused for 14 days$([[ -n "$legacy" ]] && echo ", $(echo "$legacy" | wc -l | tr -d ' ') old per-suite obj folder(s)")"
  if [[ $apply == 1 ]]; then
    find "$wt" -path '*/.cfire/*' -name '*.o' -mtime +14 -delete 2>/dev/null
    [[ -n "$legacy" ]] && echo "$legacy" | while IFS= read -r d; do rm -rf "$d"; done
  fi
done < <(git -C "$root" worktree list --porcelain | sed -n 's/^worktree //p')

# Docker, if it is running.
if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
  old=$(docker images --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' 'ghcr.io/*/flint-vault-server' | sort -r | tail -n +2 | cut -d'|' -f2)
  for img in $old; do run docker rmi "$img"; done
  docker image inspect flint-linux-check >/dev/null 2>&1 && run docker rmi flint-linux-check
  docker volume inspect flint-linux-cache >/dev/null 2>&1 && run docker volume rm flint-linux-cache
  run docker builder prune -f --max-used-space 4GB
else
  say "Docker is not running: nothing of it looked at"
fi

# Xcode.
if command -v xcrun >/dev/null; then
  run xcrun simctl delete unavailable
  dd="$HOME/Library/Developer/Xcode/DerivedData"
  [[ -d "$dd" ]] && find "$dd" -mindepth 1 -maxdepth 1 -mtime +14 | while IFS= read -r d; do run rm -rf "$d"; done
fi

# Test temp folders left by killed runs.
find "${TMPDIR:-/tmp}" -maxdepth 1 -name 'flint-*' -mtime +1 2>/dev/null | while IFS= read -r d; do run rm -rf "$d"; done

say "after: $(free)"
