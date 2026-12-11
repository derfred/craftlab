#!/bin/sh
# Wrong: the two commits are there, but no .gitattributes, so git diff shows "Binary files
# differ" and answer.txt holds that line instead of the parameter change.
set -e
out=$1; here=$(pwd)
mkdir -p "$out" && cd "$out"
git init -q
git config user.email learner@example.invalid
git config user.name Learner
solidcraft-cli run "$here/start.json" --save cover.sc --quiet
git add cover.sc
git commit -qm "Cover plate, 60 mm"
solidcraft-cli run --in cover.sc --param 'width=80 mm' --save cover.sc --quiet
git commit -qam "Cover plate, 80 mm"
git diff HEAD~1 HEAD -- cover.sc > answer.txt
git add answer.txt
git commit -qm "What the diff showed"
