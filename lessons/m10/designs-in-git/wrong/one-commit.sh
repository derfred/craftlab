#!/bin/sh
# Wrong: textconv is set up, but the change was never committed on its own: one commit holds the
# 80 mm design, so there is no diff of the parameter to read.
set -e
out=$1; here=$(pwd)
mkdir -p "$out" && cd "$out"
git init -q
git config user.email learner@example.invalid
git config user.name Learner
printf '*.sc diff=solidcraft\n' > .gitattributes
solidcraft-cli run "$here/start.json" --param 'width=80 mm' --save cover.sc --quiet
printf '' > answer.txt
git add .gitattributes cover.sc answer.txt
git commit -qm "Cover plate"
