#!/bin/sh
# Builds the hand-in a correct learner makes: a repository in $1 with the textconv attributes,
# cover.sc committed at width 60 mm, then again at width 80 mm, and answer.txt.
# Usage: reference.sh OUT_DIR   (run from the lesson folder; needs git and solidcraft-cli)
set -e
out=$1; here=$(pwd)
mkdir -p "$out" && cd "$out"
git init -q
git config user.email learner@example.invalid
git config user.name Learner
git config diff.solidcraft.textconv "solidcraft-cli textconv"
printf '*.sc diff=solidcraft\n' > .gitattributes
solidcraft-cli run "$here/start.json" --save cover.sc --quiet
git add .gitattributes cover.sc
git commit -qm "Cover plate, 60 mm"
solidcraft-cli run --in cover.sc --param 'width=80 mm' --save cover.sc --quiet
git commit -qam "Cover plate, 80 mm"
git diff HEAD~1 HEAD -- cover.sc | grep '^[-+] *"expr"' > answer.txt
git add answer.txt
git commit -qm "What the diff showed"
