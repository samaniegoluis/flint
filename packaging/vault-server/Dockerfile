# flint-vault-server's image (milestone 42, D-092, D-097): the server built from this
# repo with cfire pinned to the release Flint is built against, then copied alone into a
# slim Debian with libsodium, run as an unprivileged user over a volume at /data.
#
#   scripts/server-image.sh            # builds it (context: the repo root)
#   scripts/server-image.sh --push     # builds for amd64 and pushes to GHCR (D-186)
#   scripts/server-image.sh --arm64    # builds for arm64, kept local
FROM debian:trixie AS build

# cfire's published Linux archive, as scripts/linux/Dockerfile installs it (migration
# step 4): checked against the release's SHA256SUMS.txt, unpacked in install.sh's layout
# without its installer. TARGETARCH picks it, so `--push` builds both platforms.
ARG CFIRE_VERSION=0.14.1
ARG CFIRE_SHA256_ARM64=fdc202e1ed4efde3cd1aff9b4221df1edb2eb80379877be1620d44b8c08f2d2c
ARG CFIRE_SHA256_AMD64=c28537b3c01f30028e63fb90652b0d93110319ac33a1de2969ff053231b53755
ARG TARGETARCH

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        clang curl ca-certificates pkg-config libsodium-dev \
    && rm -rf /var/lib/apt/lists/*

RUN case "${TARGETARCH:-$(dpkg --print-architecture)}" in \
        arm64) arch=arm64;  sum="$CFIRE_SHA256_ARM64" ;; \
        amd64) arch=x86_64; sum="$CFIRE_SHA256_AMD64" ;; \
        *) echo "no cfire archive for ${TARGETARCH:-?}" >&2; exit 1 ;; \
    esac \
    && name="cfire-v${CFIRE_VERSION}-linux-${arch}" \
    && mkdir /tmp/cfire && cd /tmp/cfire \
    && curl -fsSLO "https://github.com/gsandoval/cfire/releases/download/v${CFIRE_VERSION}/${name}.tar.gz" \
    && echo "${sum}  ${name}.tar.gz" | sha256sum -c - \
    && tar xzf "${name}.tar.gz" \
    && install -D -m 755 "${name}/cfire" /usr/local/bin/cfire \
    && mkdir -p /usr/local/share/cfire \
    && cp -R "${name}/runtime" /usr/local/share/cfire/runtime \
    && cd / && rm -rf /tmp/cfire \
    && cfire --version

WORKDIR /flint
COPY build.cf ./
COPY scripts/version.sh scripts/
COPY src src
# No .git in the context: the version comes from scripts/server-image.sh.
ARG FLINT_VERSION=0.0.0-dev
# The native shim's pkg-config folder (what scripts/env.sh sets on a workstation).
ENV FLINT_VERSION=$FLINT_VERSION PKG_CONFIG_PATH=/flint/src/adapters/pkgconfig/linux
RUN cfire build flint-vault-server \
    && install -D -m 755 build/flint-vault-server /out/flint-vault-server

FROM debian:trixie-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        libsodium23 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home-dir /data --shell /usr/sbin/nologin flint \
    && mkdir -p /data && chown flint:flint /data && chmod 700 /data
COPY --from=build /out/flint-vault-server /usr/local/bin/flint-vault-server
USER flint
ENV FLINT_VAULT_DATA=/data FLINT_VAULT_LISTEN=0.0.0.0:8787
VOLUME /data
EXPOSE 8787
ENTRYPOINT ["/usr/local/bin/flint-vault-server"]
CMD ["serve"]
