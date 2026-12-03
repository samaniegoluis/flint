#!/usr/bin/env bash
# Builds flint-vault-server's Docker image (milestone 42, D-092) from
# packaging/vault-server/Dockerfile, tagged with Flint's version and `latest`.
#
#   scripts/server-image.sh            # this machine's platform, loaded into Docker
#   scripts/server-image.sh --arm64    # linux/arm64, loaded into Docker, never pushed
#   scripts/server-image.sh --push     # linux/amd64 only, pushed to GHCR
#
# GHCR gets linux/amd64 alone and no buildx attestations (D-186): the owner's Dokploy
# is the image's only user. --arm64 checks that the image still builds for arm64.
# Pushing needs `docker login ghcr.io` first. GitHub Actions takes this over with CI
# (ROADMAP §7).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
repo="${FLINT_SERVER_IMAGE:-ghcr.io/samaniegoluis/flint-vault-server}"
version="$("$root/scripts/version.sh")"
mode="${1:-}"
case "$mode" in
  ""|--push|--arm64) ;;
  *) echo "usage: scripts/server-image.sh [--push | --arm64]" >&2; exit 2 ;;
esac

args=(-f "$root/packaging/vault-server/Dockerfile" --build-arg "FLINT_VERSION=$version"
      -t "$repo:$version" -t "$repo:latest")
case "$mode" in
  --push)
    if [[ "$version" == *-* ]]; then
      echo "server-image: $version is not a release; push only a tagged version" >&2
      exit 2
    fi
    docker buildx build --platform linux/amd64 --provenance=false --sbom=false --push \
      "${args[@]}" "$root"
    ;;
  --arm64)
    docker buildx build --platform linux/arm64 --provenance=false --load "${args[@]}" "$root"
    ;;
  *)
    docker build --load "${args[@]}" "$root"
    ;;
esac
echo "server-image: $repo:$version"
