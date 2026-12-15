# syntax=docker/dockerfile:1
# The content pipeline's image (tools/pipeline.mjs): the tools the pipeline runs, no lessons and no
# SolidCraft. The entrypoint clones the repository at $CRAFTLAB_REF (default main) and runs the
# pipeline on it, so lessons and tools are always the branch's, and the pipeline downloads the
# SolidCraft release it works with. The image only changes when the tools need another system
# package.
#
#   docker build -t craftlab-pipeline pipeline
#   docker run --rm craftlab-pipeline --solidcraft latest --mvp
#   docker run --rm -v /path/to/s3:/s3 -e CRAFTLAB_S3_DIR=/s3 craftlab-pipeline --publish --report
#
# Packages: Xvfb and ImageMagick's `import` (the recorder grabs the display), ffmpeg (Debian's
# writes H.264 MP4), Ruby (the linter), git and curl; the rest are the libraries SolidCraft's
# desktop app loads at run time (X11/xkb, EGL with Mesa's software renderer, Vulkan, D-Bus).

FROM node:24-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl git ruby \
      xvfb xauth imagemagick ffmpeg fonts-dejavu-core \
      libegl1 libgl1 libgl1-mesa-dri libvulkan1 mesa-vulkan-drivers \
      libx11-6 libx11-xcb1 libxcursor1 libxi6 libxrandr2 libxkbcommon0 libxkbcommon-x11-0 libxcb-xkb1 \
      libwayland-client0 libwayland-egl1 libdbus-1-3 \
 && rm -rf /var/lib/apt/lists/*
COPY run.sh /usr/local/bin/craftlab-pipeline
# The node image's unprivileged user (uid 1000); the work and cache folders are its own.
USER node
ENV CRAFTLAB_REPO=https://github.com/derfred/craftlab.git \
    CRAFTLAB_REF=main \
    CRAFTLAB_CACHE=/home/node/.cache/craftlab \
    CRAFTLAB_CHECKOUT=/home/node/craftlab
WORKDIR /home/node
ENTRYPOINT ["craftlab-pipeline"]
