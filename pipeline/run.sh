#!/bin/bash
# The pipeline image's entrypoint: clones craftlab at $CRAFTLAB_REF into $CRAFTLAB_CHECKOUT (or
# uses what is there when CRAFTLAB_REF is empty, for a mounted working copy) and runs
# tools/pipeline.mjs there with the arguments given.
set -euo pipefail
if [ -n "${CRAFTLAB_REF:-}" ]; then
  rm -rf "$CRAFTLAB_CHECKOUT"
  git clone --quiet --depth 1 --branch "$CRAFTLAB_REF" "$CRAFTLAB_REPO" "$CRAFTLAB_CHECKOUT" 2>/dev/null \
    || { git clone --quiet "$CRAFTLAB_REPO" "$CRAFTLAB_CHECKOUT" && git -C "$CRAFTLAB_CHECKOUT" checkout --quiet "$CRAFTLAB_REF"; }
fi
cd "$CRAFTLAB_CHECKOUT"
echo "craftlab $(git rev-parse --short HEAD 2>/dev/null || echo '(no git)') ($CRAFTLAB_REF)"
exec node tools/pipeline.mjs "$@"
