---
id: m10.designs-in-git
title: Read a design's changes in git
module: m10
level: L2
minutes: 15
skills: [designs in git, textconv, reading a design diff]
requires: [m2.parametric-plate]
runs_in: [desktop]
start: start.json
variants: [by-hand]
hand_in:
  kind: git
  accept: [cover.sc, .gitattributes, answer.txt]
  runs_learner_code: false
---

## Goal

Keep a design in a git repository so that `git diff` shows what changed in it (a parameter going
from 60 mm to 80 mm) instead of "Binary files differ". This is the basic setup; A6 builds checks
in CI on top of it.

## Coming from another CAD tool

A `.sc` design is a ZIP container, so git sees changed binary data. SolidCraft ships a converter,
`solidcraft-cli textconv`, that prints a design as stable, line-by-line text: git runs it before
diffing when the repository's `.gitattributes` says so and your git config names the command. A
design saved as `.json` is plain text already and needs no setup, but keeps an imported STEP file
as one very long line; for designs with imports keep `.sc` and use textconv.

## Steps

1. Make a folder `cover-plate`, run `git init` in it, and open the start file. Save it there as
   `cover.sc`.
2. Create `.gitattributes` in the folder with the line `*.sc diff=solidcraft` (the user guide's
   Designs in Git section lists the other extensions: `.scprt`, `.scasm`, `.scdwg`, `.scdwgt`).
3. Once per computer: `git config --global diff.solidcraft.textconv "solidcraft-cli textconv"`.
   Git never runs a program that a repository names, so this part can't live in the repository.
4. Commit both files.
5. In SolidCraft, change `width` from 60 mm to 80 mm, save, and commit again.
6. Run `git diff HEAD~1 HEAD -- cover.sc`. Copy the two lines that show the parameter's
   `"expr"` changing into `answer.txt`, and commit it.

## Spec

The hand-in is a git repository in which:

- `.gitattributes` routes `*.sc` through the `solidcraft` diff driver;
- `cover.sc` has at least two commits, the first with `width` = 60 mm and the last with 80 mm;
- `answer.txt` holds the two `"expr"` lines of the textconv diff between them.

## Hints

### Concept

Two halves: the repository says *which* files use the `solidcraft` driver (`.gitattributes`), each
computer says *what program* that driver runs (`git config`). With only the first half, git still
prints "Binary files differ".

### Command

`solidcraft-cli textconv cover.sc` prints what git will compare; run it by hand once to see it.
`git diff --no-textconv` shows the raw change again.

### Show me

[Watch the diff before and after textconv](script:hint-diff)

## Hand in

Hand in the `cover-plate` folder, a git repository (on the desktop, the lesson viewer's **Hand in
folder** button).

## Format notes

- An artifact lesson: nothing is graded in the design. `check.yaml` uses `artifact` items
  (`artifact: {as: git}` with sub-checks `file_matches`, `commits_touching`, `at_revision`,
  `textconv_diff_matches`; the sub-check keys are still provisional).
  `read-diff` is a `self_check`: ticked by the learner, never graded. The checker computes the textconv
  diff itself (`solidcraft-cli textconv` on both revisions, then diff), so it doesn't depend on the
  learner's git config.
- The fixtures are shell scripts that build a hand-in folder (`reference.sh OUT`,
  `wrong/*.sh OUT`), not command scripts; the format's `fixtures` map needs to allow that.
- The script needs a terminal: `terminal:` actions (provisional) type into a recorded shell next
  to the app.
- **Hand in folder** is a provisional lesson-viewer action (desktop only). On the web this lesson
  can't be checked; `runs_in: [desktop]`.
- `--param 'width=80 mm'` writes the expression as given; `--param width=80mm` writes `80mm`, and
  the diff line differs accordingly. The answer check compares with the checker's own diff, so
  either passes.
