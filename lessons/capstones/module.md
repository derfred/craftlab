---
id: cap
title: Capstones
level: L4
after: [m9, a5]
lessons:
  - enclosure
  - gearbox
  - product-family
  - import-modernise
---

Four projects that each use several modules and end the way real work ends: the design survives a
change to its driving parameters, and an agent reviews it. Unlike the exercises, a capstone gives
**requirements**, not a drawing. You choose the sizes; the checker grades whether the requirements
hold, before and after the change.

## Coming from another CAD tool

Nothing new to bridge: these are the skills of the core and AI tracks used together. What may be
new is how they're graded. There is no reference volume to hit. The checks ask questions a reviewer
would ask (does the board fit, does anything collide through the whole motion, do the screw holes
line up, does the part still rebuild when the board gets bigger) and measure the answers.

## How a capstone is graded

- **Requirement checks**, not target values: interference and clearance against given bodies,
  "contains" and "coaxial" relations, ratios, rebuild status.
- **Change tests on given driving parameters.** The start design or the spec names them (the
  board's size, the centre distance); the checker changes them on a copy and runs the requirement
  checks again.
- **Milestones.** Each capstone is one lesson with three or four milestones, each a group of checks.
  Progress records which milestones pass, so a long project can be handed in in stages.
- **Agent review as a structured answer.** The agent writes what it measured into named
  parameters (`review_*`) and selects what it finds wrong; the checker measures the same things
  itself and compares. No model grades another model.

## Lessons

| Lesson | Uses | Milestones |
|---|---|---|
| `cap.enclosure` | M1–M3, M5, M7, M9, A4 | fits the board; survives a bigger board; drawing and 3MF; agent review |
| `cap.gearbox` | M3, M5, M8, A8 | gears that mesh at the ratio; clear through a full turn; exploded view and housing change; agent review |
| `cap.product-family` | M2, A3, A5, A6 | six family members; acceptance checks in CI that catch broken members; agent review |
| `cap.import-modernise` | M4, M10, A4 | identical rebuild; three change tests; Import gone; agent review |

None is in the MVP.
