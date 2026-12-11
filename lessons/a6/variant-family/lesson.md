---
id: a6.variant-family
title: Twelve flanges, built by an agent, checked by CI
module: a6
level: L3
minutes: 60
skills: [variants from one design, delegating to an agent, regression checks in CI, designs in git]
requires: [a6.scripts-and-sweeps, a5.bridged-and-headless, m2.three-change-tests]
runs_in: [desktop]
start: start.json
variants: [assistant]
hand_in:
  kind: git                   # a URL the checker clones, or a zip; graded at HEAD
  accept: [part.json, variants.csv, check-variants]
  runs_learner_code: true     # the checker runs ./check-variants
---

## Goal

Have an agent turn the flange into a family of 12 aluminium variants in a git repository, with
a check that builds every variant and compares its mass, run by CI on every push. You hand in
the repository; the checker reruns your check, and then breaks your repository on purpose to
see whether your check notices.

## Coming from another CAD tool

The closest thing is a family table plus a release checklist that someone runs by hand. Here the
family is a table of parameter values, the design is a script in git, and the checklist is a
program CI runs. The new part is the last check: a test that never fails is no test, so the
checker plants a wrong mass and a wrong hole size and expects your CI to go red.

## Spec

The flange of m2.three-change-tests in Aluminum (2.7 g/cm³), with `bore_d` = 30 mm and
`hole_d` = 6.6 mm fixed, in 12 variants: every combination of

| Parameter | Values |
|---|---|
| `od` | 80, 100, 120 mm |
| `n` | 4, 6 |
| `t` | 8, 12 mm |

named `FL-<od>-<n>-<t>` (FL-80-4-8 … FL-120-6-12). Hand in a git repository (a URL the checker
can clone, or a zip of the folder with its `.git`) whose last commit holds:

| File | What it is |
|---|---|
| `part.json` | the design, as a command script with `parameters.add` for `od`, `n`, `t`, `bore_d` and `hole_d`, the body in Aluminum |
| `variants.csv` | columns `name,od,n,t,mass_g`, one row per variant, lengths in mm, mass in g |
| `check-variants` | an executable (any language) that builds every row of `variants.csv` from `part.json` and exits non-zero if any variant fails to build, is not one body, or is more than 0.5 % off its `mass_g` |
| a CI configuration | GitHub Actions, GitLab CI, Forgejo or Woodpecker, running `./check-variants` on every push |

`check-variants` may call `solidcraft-cli`, the `solidcraft` command of the Python package, or
the Python API; the checker runs it with `solidcraft-cli` 0.59.0 on PATH and the environment
variable `SOLIDCRAFT=solidcraft-cli`.

Expected masses (the checker computes them itself; they're here so you can check the agent's):

| Variant | Mass | Variant | Mass |
|---|---|---|---|
| FL-80-4-8 | 90.349 g | FL-100-6-8 | 149.944 g |
| FL-80-4-12 | 135.524 g | FL-100-6-12 | 224.916 g |
| FL-80-6-8 | 88.871 g | FL-120-4-8 | 226.066 g |
| FL-80-6-12 | 133.307 g | FL-120-4-12 | 339.099 g |
| FL-100-4-8 | 151.422 g | FL-120-6-8 | 224.588 g |
| FL-100-4-12 | 227.133 g | FL-120-6-12 | 336.882 g |

## Steps

1. Make an empty git repository and open a terminal agent there with SolidCraft's MCP server
   and skills (a5.bridged-and-headless). The in-app Assistant can build the design but has no shell, so the
   repository work needs a terminal agent.
2. Give the agent the task below. Let it work; answer its questions.
3. Read what it made before you commit: does `check-variants` compare masses, or only build?
   Does `part.json` use `parameters.add`, so `--param` works?
4. Break it yourself once: change one mass in `variants.csv` and run `./check-variants`. It must
   fail. Put the mass back.
5. Commit, push, and watch CI go green. Hand in the URL.

```prompt
In this repository, make a family of 12 flange variants with SolidCraft, from one design.
The flange: outside diameter od, bore bore_d = 30 mm, thickness t, n bolt holes of
hole_d = 6.6 mm on a bolt circle (od + bore_d)/2, first hole on +X, lying on XY, centred on
the origin, in Aluminum. Variants: od in {80, 100, 120} mm, n in {4, 6}, t in {8, 12} mm,
named FL-<od>-<n>-<t>.
1. part.json: the design as a solidcraft-cli command script, with parameters.add for od, n,
   t, bore_d and hole_d, so `solidcraft-cli eval part.json --param od=100mm` works.
2. variants.csv with columns name,od,n,t,mass_g: measure each variant with solidcraft-cli eval.
3. check-variants: an executable that builds every row from part.json and exits non-zero if
   a variant fails to build, isn't one body, or is more than 0.5 % off mass_g. Use the command
   in $SOLIDCRAFT if set, else solidcraft-cli.
4. A GitHub Actions workflow that installs solidcraft 0.59.0 and runs ./check-variants.
Show me that check-variants fails when one mass in variants.csv is changed by 5 %.
```

## Hints

### Concept

The masses in `variants.csv` are the frozen expectation; `check-variants` compares the design
against them. Freeze them once from a build you have reviewed (the table above), and after
that change them only when the design is meant to change.

### Command

`solidcraft-cli eval part.json --param od=100mm --param n=6 --param t=12mm --json-out m.json`:
`total.mass_g` and `body_count`. `inspect.parameter_variants` measures up to 12 sets in one
call. The `solidcraft-checking` skill has a test template for designs in git.

### Show me

[Watch the check being broken on purpose](script:hint-break)

## With the Assistant

The whole lesson is agent work. What to look for in its result:

- `check-variants` reads the masses from `variants.csv` and compares; an agent asked to "check
  the variants" often only checks that each builds.
- `part.json` uses `parameters.add`; a script with numbers typed in, or with inline
  definitions, can't take `--param`.
- The CI file pins the SolidCraft version. Masses can move by a rounding between releases; an
  unpinned CI goes red for reasons that aren't yours.

## Stretch

Add a second check to `check-variants`: every variant's bolt holes are 6.6 mm and on the bolt
circle (`body_topology` cylinders, or a comparison with the variant's STEP export). Then ask the
agent to plant a bug that only that check catches.

## Format notes

- Artifact checks as in a6.scripts-and-sweeps, plus `hand_in.kind: git` (the checker clones,
  checks out the last commit, and grades only tracked files) and three more artifact forms:
  `run` (execute a handed-in program in a clean checkout, with `env`, `timeout_s`, and
  `expect: {exit: 0 | nonzero}`), `mutate` (copy the checkout, change one thing, then `run`),
  and `for_each` (one build per row of a table given in check.yaml, each with `expect`).
- Running handed-in programs is safe only where the learner runs their own code: the desktop
  host on their machine, or a sandboxed checker service (no network, time and memory limits).
  Never in the web app. `runs_in: [desktop]` again stands for "local, not browser".
- `ci_status` (did the hand-in's last CI run pass) is advice only: it needs the forge's API and
  a public repository, and the checker reruns `check-variants` itself anyway.
- `self_check` for "an agent did the work": the checker can't tell who wrote the files, and
  shouldn't try.
- Fixtures are folders (`reference.handin/`, `wrong/*.handin/`). The nightly run turns each into
  a git repository (`git init`, commit everything) before checking, since nested repositories
  can't live in this repository. The reference CI file installs `solidcraft==0.59.0` from PyPI
  (per SolidCraft's docs/python-api.md); that install was not run here.
