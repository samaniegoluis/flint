#!/usr/bin/env bash
# flint-vault-server's image from the mobile branch, with the relay (mobile milestone 13,
# DM-032): main's packaging/vault-server/Dockerfile, tagged `mobile-<version>` only:
# never `latest`, never a release's tag, so a deployment of a release is never this
# image by mistake and the branch's stays apart. Dokploy points at that tag during
# spec 3; the branch itself is never pushed.
#
#   scripts/mobile/server-image.sh            # this machine's platform, loaded into Docker
#   scripts/mobile/server-image.sh --push     # linux/amd64 and linux/arm64, pushed to GHCR
#
# Pushing needs `docker login ghcr.io` first (the owner's). Prints the image's name last.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
repo="${FLINT_SERVER_IMAGE_REPO:-ghcr.io/samaniegoluis/flint-vault-server}"
version="$("$root/scripts/version.sh")"
tag="mobile-$version"
push=0
[[ "${1:-}" == "--push" ]] && push=1

# A tag Docker takes: letters, digits, `_`, `.`, `-`; `+` (a version's build part) is not.
tag="${tag//+/-}"
if [[ ! "$tag" =~ ^mobile-[0-9A-Za-z_.-]+$ || "$tag" == "latest" ]]; then
  echo "server-image: '$tag' is not a mobile tag" >&2
  exit 2
fi
if [[ $push -eq 1 && -n "$(git -C "$root" status --porcelain -- src build.cf packaging)" ]]; then
  echo "server-image: the code has uncommitted changes; commit them so the tag names them" >&2
  exit 2
fi

# cfire's pin: main's packaging/vault-server/Dockerfile still names 0.12.7, which the
# code (on 0.13.3 since main's milestone 87, D-165) no longer builds with; the Linux
# check's Dockerfile carries the current pin and its checksums, so the image takes them
# from there. Main's fix arrives with the next merge of main and makes this a no-op.
pin_of() { sed -n "s/^ARG $1=//p" "$root/scripts/linux/Dockerfile" | head -1; }
args=(-f "$root/packaging/vault-server/Dockerfile" --build-arg "FLINT_VERSION=$version" -t "$repo:$tag")
for name in CFIRE_VERSION CFIRE_SHA256_ARM64 CFIRE_SHA256_AMD64; do
  value="$(pin_of "$name")"
  if [[ -z "$value" ]]; then
    echo "server-image: no $name in scripts/linux/Dockerfile" >&2
    exit 2
  fi
  args+=(--build-arg "$name=$value")
done
if [[ $push -eq 1 ]]; then
  docker buildx build --platform linux/amd64,linux/arm64 --push "${args[@]}" "$root"
else
  docker build --load "${args[@]}" "$root"
fi
echo "server-image: $repo:$tag"
