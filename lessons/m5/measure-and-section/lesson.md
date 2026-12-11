---
id: m5.measure-and-section
title: Measure what you can't see
module: m5
level: L2
minutes: 20
skills: [Measure, Section Analysis, Compare Bodies, recording answers as parameters]
requires: [m0.first-look, m2.parametric-plate]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Find three things about a valve block that the outside doesn't show: how deep its bore goes, its
thinnest wall, and how much material a design revision removed. You learn Measure, Section
Analysis and Compare Bodies, and the course's way of handing in a measured answer.

## Coming from another CAD tool

**Measure** (Inspect) takes one or two picks and gives distance, angle, area or a body's
properties; with nothing picked it measures the bodies. **Section Analysis** cuts the view, not
the model: the bodies are unchanged, and each section plane is listed in the browser's Analysis
folder. **Compare Bodies** lays two bodies over each other and reports where only one of them has
material, and how much.

## Spec

The start file holds two revisions of the same valve block, `Rev A` (grey) and `Rev B`, in the
same place: a 50 × 40 × 30 mm block with a blind bore from the front face and a cross hole from
the top. Find:

1. **`answer_bore_depth`**: how deep the bore in `Rev B` goes, from the front face to its flat end.
2. **`answer_min_wall`**: the thinnest wall of `Rev B` between the bore and the outside.
3. **`answer_diff_volume`**: how much more material `Rev A` has than `Rev B`, in mm³.

Hand in each answer as a **user parameter** with that name: a length with its unit for the first
two (`32 mm`), a plain number for the third. Don't change the bodies.

| Answer | Tolerance |
|---|---|
| `answer_bore_depth` | ± 0.1 mm |
| `answer_min_wall` | ± 0.1 mm |
| `answer_diff_volume` | ± 1 mm³ |

## Hints

### Concept

Hide `Rev A` (its eye in the browser) while you measure `Rev B`. A section through the bore's axis
shows its end and the walls round it; Measure between two faces gives the distance. Compare Bodies
needs both revisions shown.

### Command

**Section Analysis** (Inspect) on the YZ plane moved to x = 20. **Measure**: the front face and the
bore's end face; the bore and the bottom face. **Compare Bodies** with `Rev A` and `Rev B`.
**Change Parameters** to add the three answers.

### Show me

[Watch the section and the two measurements](script:hint-section) ·
[Watch Compare Bodies](script:hint-compare)

## With the Assistant

```prompt
This design has two bodies, Rev A and Rev B, in the same place. Without changing them, find: the
depth of Rev B's bore from the front face, Rev B's thinnest wall between the bore and the
outside, and how much more volume Rev A has than Rev B. Use measuring and inspect.compare, tell
me how you got each number, and add them as parameters answer_bore_depth, answer_min_wall (lengths) and
answer_diff_volume (a plain number in mm³).
```

Compare its method with yours. A common slip: taking the thinnest wall from the thickness
analysis, which samples the mesh and reports 4.007 mm, where Measure between the faces gives 4.

## Format notes

- **Answers as user parameters** (provisional convention, check kind `answer`): the learner adds a
  parameter per answer; the checker reads `parameters.list` (read-only) and compares the value in
  the given unit. A parameter is the only structured, named value a learner can put in a design
  without a plugin. A number with a unit the learner chooses (`804 mm^3`, `0.804 cm^3`) should
  be converted, not refused.
- **`unchanged: {from: start, ignore: ["parameter:answer_*"]}`** plus `body_volumes`: the
  bodies' volumes, the timeline and the parameters other than the `answer_` ones are the start's. Shared with the A4 review convention.
- **Two bodies in one place** is deliberate (a revision laid over another). The checker must not
  treat their overlap as a modelling error.
