---
id: a9.planted-bug-report
title: Report a failure the way maintainers want it
module: a9
level: L2
minutes: 30
skills: [reproducing in a fresh design, minimising a command script, finding the boundary, the report template]
requires: [a5.connect-agent]
runs_in: [desktop]
start: start.json
variants: [assistant]
hand_in:
  kind: folder                # report/
  accept: [repro.json, boundary.json, report.md]
  runs_learner_code: true     # the checker runs repro.json
---

## Goal

A colleague's battery sled stops rebuilding when its wall is made thicker. Have an agent with the
`solidcraft-reporting` skill turn that into a bug report: a two-line command script that fails the
same way in a fresh design, the boundary where it starts failing, and the exact message. You hand
in the report folder; the checker re-runs your script and sees the failure itself.

## Coming from another CAD tool

The failure here is planted on purpose. It is a real SolidCraft message from a real limit, chosen
because it can never go away: a shell whose two walls are thicker than the part is wide leaves no
room for a cavity, in any CAD program, in any version. That makes it a fair exercise that won't
break when SolidCraft improves. What you practise, reproducing, shrinking, measuring the boundary,
quoting exactly, is the same for a real bug.

## Spec

The start design, `battery-sled`, is a 60 × 12 × 25 mm open box (Shell, `wall` = 2 mm) with filleted
corners, a drain slot and a strap hole. The story: "Set `wall` to 6 mm for the drop-test version and
the Hollow feature goes red."

Hand in a folder `report/` with three files:

| File | Holds |
|---|---|
| `repro.json` | the smallest command script that still fails: at most 3 commands, no parameters, round numbers |
| `boundary.json` | `{"step", "command", "field", "works_at", "fails_at", "unit"}`: the failing step of `repro.json`, the field you varied, a value that builds and one that fails, at most 0.5 apart |
| `report.md` | the report, in the skill's template: Reproduced on (with the version), Steps, the script as a `json` block, Expected, Actual with the error copied exactly, Attachments |

The checker runs `repro.json` and expects it to fail at that step with the planted failure (a Shell
with no room for its cavity), runs it once more without that step and expects it to build, sets the
field to `works_at` and `fails_at` and expects build and fail, and reads `report.md` for the
template's headings, the version, the exact error line, the same script, and no file paths from your
computer.

## Steps

1. Open the start file. Set `wall` to 6 mm in Change Parameters and see Hollow fail. Set it back.
2. In a terminal agent connected to SolidCraft (A5), send the prompt below.
3. Read the report it writes. Check the Expected section in particular: it is your claim, not the
   agent's guess about the cause.
4. Hand in the `report/` folder (lesson viewer: **Hand in folder**).

```prompt
Use the solidcraft-reporting skill. The design open in the app fails when its parameter wall is set
to 6 mm: the Hollow feature errors. Reproduce it in a fresh design, headless, with a command script.
Shrink it to the fewest steps that fail with the same message, using solid.box instead of
sketches and plain numbers instead of parameters. Find the boundary: the largest wall that still
builds and the smallest that fails, within 0.5 mm. Write report/repro.json, report/boundary.json
({"step", "command", "field", "works_at", "fails_at", "unit"}) and report/report.md from the
skill's template. Do not search GitHub and do not file anything.
```

## Hints

### Concept

Minimise while the *same* failure happens: drop the fillet, the slot, the hole, the appearance and
the parameters, one at a time, re-running after each. When removing anything more makes it pass,
stop. Then vary one number to find the boundary: it often names the cause better than a guess.

### Command

`solidcraft-cli script battery-sled.sc --out repro.json` writes the history as a script;
`solidcraft-cli run repro.json` stops at the first failing step and names it. Edit, run, repeat.

### Show me

[Watch a script being shrunk](script:hint-shrink)

## Format notes

- An artifact lesson: the hand-in is a folder, not a design (`hand_in` in the front matter).
  `check.yaml` uses `artifact` items
  with provisional sub-keys (`runs`, `fails_with`, `builds_without_step`, `boundary`,
  `markdown_has`, `quotes_error_of`, `no_match`). `artifact-check.py` is a sketch of the checker
  for this lesson (stdlib Python plus `solidcraft-cli`); it is what verified the fixtures.
- **The planted failure and why it is stable.** A shell of wall t on a body w wide needs 2t < w;
  at t = w/2 the cavity has no room, which is geometry, not a missing feature. The checker keys on
  the failing command (`solid.shell`) or a failing `ShellFeature` in the timeline, and on exit
  status, never on the message wording; the message is compared only with the checker's own run on
  the same version, so a reworded message in a later release doesn't break the lesson. The nightly
  run would catch the one way it could change (a release that "succeeds" with a solid block).
- The report's "Expected" is the learner's claim and isn't graded for content; the reference asks
  for the message to name the thickest wall that fits, which is a fair real request.
- The wrong hand-ins are folders (`wrong/<name>/`), not command scripts.
- The prompt keeps the agent off GitHub; `solidcraft-reporting` step 6 otherwise searches and
  offers to file upstream.
