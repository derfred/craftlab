---
id: a6.scripts-and-sweeps
title: The design as a script, and what a sweep can't see
module: a6
level: L3
minutes: 40
skills: [Export Command Script, solidcraft-cli run and eval, --param, parameter sweeps, parameter variants]
requires: [m2.three-change-tests, a5.bridged-and-headless]
runs_in: [desktop]
start: start.json
variants: [by-hand]
hand_in:
  kind: folder                # uploaded as a folder or a zip
  accept: [flange.json, flange-od100.step, answers.yaml]
  runs_learner_code: true     # the checker runs flange.json
---

## Goal

Turn the flange from m2.three-change-tests into a command script, rebuild it at another size
from a terminal, and use a parameter sweep to find where the design stops making sense. You
hand in three files; the check runs them.

## Coming from another CAD tool

If you have driven a CAD tool from a macro or an API, this is the same idea without the
recording step: the History itself exports as a list of commands, and `solidcraft-cli` replays
it with no window. What differs is that the script is the design's source, not a recording of
clicks: the parameters are its inputs (`--param od=100mm`), so one file gives every size.

## Spec

Open the start file (the flange; or your own from m2.three-change-tests, if it passes that
check). Hand in a folder with:

| File | What it is |
|---|---|
| `flange.json` | the design's History as a command script (`solidcraft-cli script`) |
| `flange-od100.step` | the flange at `od` = 100 mm, made from `flange.json` with `solidcraft-cli run … --param` |
| `answers.yaml` | two answers from a parameter sweep, below |

The sweep: run Parameter Sweep on `bore_d` from 30 to 80 mm in 10 steps (every 5 mm). Then
answer, in `answers.yaml`:

```yaml
first_bore_d_that_splits: …   # the smallest bore_d in the sweep at which the flange is no longer one body
sweep_reported_failures: …    # how many values the sweep itself reported as failing
```

The sweep reports rebuild failures; a flange cut into pieces still rebuilds. To see the pieces,
measure: Compare Parameter Variants gives the body count per variant, or loop
`solidcraft-cli eval flange.json --param bore_d=…` in a shell.

## Steps

1. Save the flange as `flange.sc` (File › Save As…), then export its History as a command script:
   `solidcraft-cli script flange.sc --out flange.json`.
2. In a terminal: `solidcraft-cli eval flange.json` should print the volume the flange lesson
   expects (33,462.74 mm³).
3. `solidcraft-cli run flange.json --param od=100mm --out flange-od100.step`.
4. Run Parameter Sweep on `bore_d` (Inspect tab, or `inspect.parameter_sweep` through
   `solidcraft-cli exec --in`). Note what it reports.
5. Measure the values it called fine, and fill in `answers.yaml`.

## Hints

### Concept

A script exported from the History adds the parameters with `parameters.add`, so `--param`
can change them before the features replay. A command script you wrote with inline
definitions (`"distance": "t = 8 mm"`) can't take `--param` for those; save it as a design first.

### Command

`timeline.export_script`; `solidcraft-cli eval`, `run --param --out`; `inspect.parameter_sweep`;
`inspect.parameter_variants` (up to 12 sets of values, each with its body count and mass).

### Show me

[Watch the script being exported and replayed at another size](script:demo)

## Stretch

Write a shell loop or a short Python script that prints the body count for every `bore_d` of
the sweep, and add it to your folder as `sweep-bodies.sh` (or `.py`).

## Format notes

- **Artifact checks** (used here and in a6.variant-family): the front matter's `hand_in` says
  what the learner hands in (`kind: folder | file | git`, the files it must hold), and check.yaml
  has `artifact:` check items. An `artifact` item names a `file` and how to read it
  (`as: command_script | design | step | csv | yaml | text | executable`), then either the
  usual check keys (`expect` with `volume`, `compare` …, and `params` for `--param`),
  or file-level keys (`field` + `equals` for yaml, `contains` for text, `run` + `exit`).
  Everything is graded by running `solidcraft-cli` on the handed-in files, never by opening
  the learner's app.
- Fixtures for artifact lessons are folders: `reference.handin/`, `wrong/<name>.handin/`.
- `compare: {with: lesson:m2.three-change-tests}` for a STEP file: insert the STEP into an empty
  design, insert the reference at od = 100 mm, compare with `inspect.compare`. `at: {od: 100 mm}` sets the reference's
  parameter values (a STEP has none of its own).
- Where checks run: the web app can't run `solidcraft-cli` or read a folder, so artifact checks
  run in the desktop host (local) or a checker service. `runs_in: [desktop]` here only means
  "not in the browser"; the lesson needs a terminal, not the desktop app. Proposal: `runs_in`
  value `terminal`.
- Verified on 0.59.0: `inspect.parameter_sweep` reports 0 failures for `bore_d` 30…80 mm,
  while the flange is 4 bodies at 70 and 75 mm and a solid disc (no bore) at 80 mm, where the
  bore circle coincides with the rim. The disc at 80 mm looks like a SolidCraft quirk (two
  coincident circles giving the whole disc as a profile, silently); reported in the group
  report, not taught here.
