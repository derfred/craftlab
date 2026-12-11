# syntax=docker/dockerfile:1
# craftlab's web shell as a container: the shell's site, the lessons and SolidCraft's web app
# (wasm) on one origin, served by craftlab-web on port 8080 as an unprivileged user.
#
#   docker build -t craftlab-web .
#   docker run --rm -p 8080:8080 craftlab-web           then open http://localhost:8080/
#
# SolidCraft is taken from its release zip (solidcraft-web-<version>.zip), pinned below; set
# SOLIDCRAFT_SHA256 to check the download. Its big files are gzipped here once, so the server
# sends the .gz copies instead of compressing 230 MB of wasm per request.
# The page keeps designs in the browser's storage, which needs HTTPS (or localhost): put the
# Service behind a TLS ingress.

ARG RUST_VERSION=1.100
ARG SOLIDCRAFT_VERSION=0.60.2

# The lessons as the shell carries them: built with solidcraft-cli of the same release as the web
# app (tools/build-lessons.mjs; it needs Node and Ruby).
FROM debian:trixie-slim AS lessons
ARG SOLIDCRAFT_VERSION
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates nodejs ruby pipx \
 && rm -rf /var/lib/apt/lists/*
ENV PIPX_BIN_DIR=/usr/local/bin
RUN pipx install "solidcraft==${SOLIDCRAFT_VERSION}"
WORKDIR /src
COPY tools tools
COPY checker checker
COPY lesson-page lesson-page
COPY lessons lessons
RUN SOLIDCRAFT_CLI=solidcraft node tools/build-lessons.mjs

FROM rust:${RUST_VERSION}-slim-trixie AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY crates crates
COPY site site
COPY --from=lessons /src/build/lessons build/lessons
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    cargo build --release --locked -p craftlab-web \
 && cp target/release/craftlab-web /craftlab-web

FROM debian:trixie-slim AS solidcraft
ARG SOLIDCRAFT_VERSION
ARG SOLIDCRAFT_SHA256=""
ARG SOLIDCRAFT_URL=https://github.com/tangency-labs/solidcraft/releases/download/v${SOLIDCRAFT_VERSION}/solidcraft-web-${SOLIDCRAFT_VERSION}.zip
SHELL ["/bin/bash", "-o", "pipefail", "-c"]
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl unzip \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/web.zip "$SOLIDCRAFT_URL" \
 && if [ -n "$SOLIDCRAFT_SHA256" ]; then echo "$SOLIDCRAFT_SHA256  /tmp/web.zip" | sha256sum -c -; fi \
 && unzip -q /tmp/web.zip -d /tmp/web \
 && mv "/tmp/web/solidcraft-web-${SOLIDCRAFT_VERSION}" /srv/solidcraft \
 && test -f /srv/solidcraft/index.html -a -f /srv/solidcraft/build.json \
 && find /srv/solidcraft -type f -size +1k \
      \( -name '*.wasm' -o -name '*.js' -o -name '*.css' -o -name '*.json' -o -name '*.svg' -o -name '*.ttf' -o -name '*.webmanifest' \) \
      -exec gzip -k -9 {} + \
 && rm -rf /tmp/web /tmp/web.zip

FROM gcr.io/distroless/cc-debian13:nonroot
COPY --from=build /craftlab-web /usr/local/bin/craftlab-web
COPY --from=solidcraft /srv/solidcraft /srv/solidcraft
ENV CRAFTLAB_LISTEN=0.0.0.0:8080 \
    CRAFTLAB_APP_DIR=/srv/solidcraft
EXPOSE 8080
USER nonroot
ENTRYPOINT ["/usr/local/bin/craftlab-web"]
