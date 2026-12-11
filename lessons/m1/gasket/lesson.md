---
id: m1.gasket
title: A fully constrained gasket
module: m1
level: L1
minutes: 25
skills: [dimensions, symmetry, named dimensions, Inspect Sketch, fully constrained sketches]
requires: [m0.first-look]
runs_in: [web, desktop]
start: {by-hand: blank, assistant: blank, reviewer: wrong/positions-not-constrained.json}
variants: [by-hand, assistant, reviewer]
---

## Goal

Draw a flat gasket and constrain its sketch until nothing is free, using Inspect Sketch to find
what still moves. The check grades the part, the names of its key dimensions, two change tests,
and that the sketch has no degrees of freedom left.

## Coming from another CAD tool

Fully constrained means the same here: zero degrees of freedom, geometry drawn dark. The fastest
way to find the last free point is not to drag things but to open **Inspect Sketch**: it lists
every point with `fully constrained` yes or no and gives the count of what is left. And instead
of a separate parameters step, type the name into the dimension: `length = 90`.

## Spec

A 2 mm gasket, centred on the origin, in the XY plane:

- Outline: 90 × 50 mm, corners rounded R8.
- Two bolt holes, Ø9, on the long centre line, 70 mm apart and symmetric about the centre.
- A Ø26 opening in the centre.

(Drawing: top view, the outline with its four R8 corners, the three holes on the horizontal
centre line, overall 90 and 50, hole pitch 70, Ø9 ×2, Ø26; side view 2 mm thick.)

| Named dimension | Value | Drives |
|---|---|---|
| `length` | 90 mm | the outline's long side |
| `width` | 50 mm | the short side |
| `bolt_pitch` | 70 mm | the distance between the bolt holes' centres |
| `bore_d` | 26 mm | the centre opening |

Name the corner radius and the bolt diameter too if you like (`corner_r`, `bolt_d`); the check
doesn't require them. The check changes `length` to 110 mm (the gasket must grow equally both
ways) and `bore_d` to 30 mm on a copy of your design.

## Hints

### Concept

Symmetry about the sketch's vertical axis keeps the bolt holes centred, and a hole centre that is
level with the origin needs one more constraint, not a dimension of 0. Every circle needs its
centre fixed two ways and its size once: count before you look.

### Command

Center Rectangle with its two dimensions, Fillet (SKETCH tab) on the four corners, Circle three
times, then Symmetry (the two bolt holes and the vertical axis), Horizontal (origin and one bolt
centre), Dimension. **Inspect Sketch** shows what is left. Finish Sketch, Extrude 2 mm.

### Show me

[Watch the outline being dimensioned with names](script:hint-outline) ·
[Watch Inspect Sketch find the last free points](script:hint-inspect)

## With the Assistant

Ask the Assistant for the same gasket. Agents tend to place circles by coordinates and stop
there: the part looks right and the sketch is half free.

```prompt
Make a 2 mm thick gasket in one sketch on XY, centred on the origin: a 90 × 50 mm outline with
R8 corners, two Ø9 bolt holes on the long centre line 70 mm apart, and a Ø26 hole in the centre.
Name the dimensions length, width, bolt_pitch and bore_d, keep the bolt holes symmetric about the
centre, and leave the sketch fully constrained (sketch.solve must report dof 0).
```

Run the check. If `constrained` fails, ask the agent to run `sketch.inspect` and list the points
that are not fully constrained, and fix them with constraints rather than numbers.

## Agent as reviewer

Open the start file for this section (a gasket whose bolt holes were placed by coordinates) and
let the agent find and fix what is free without moving anything.

```prompt
Inspect the sketch Gasket. List every point that is not fully constrained and say why. Then make
the sketch fully constrained without moving any geometry: the bolt holes symmetric about the
vertical axis and level with the origin, their pitch named bolt_pitch (70 mm), their diameter
named bolt_d (9 mm).
```

The reviewer variant is graded on the result: the same checks as the by-hand variant.

## Stretch

Add a Ø4 locating hole on the vertical centre line, 18 mm above the centre, and keep the sketch
fully constrained.

## Format notes

- Two sketch kinds that v0 doesn't have: `sketch: {of: features, dof: 0}` (every sketch a
  solid feature uses has no freedom left) and `sketch_profile` (the area and hole count of the
  region the extrude uses). Where they come from: eval's `sketches[]` has `dof`, `profiles`
  (a count) and `status` for every sketch; `sketch.inspect` (read-only) adds `fully_constrained`,
  per-point `fully_constrained` and `profiles[]` with `area_mm2`, `holes` and `curves`; which
  sketch a feature uses is `definition.sketch` in `timeline.inspect`. A name-based form
  (`sketch: {name: Gasket, dof: 0}`) is too strict for learners who name sketches as they like.
- `bbox` with positions (`min`, `max`) rather than sizes: the spec fixes the part on the origin,
  and the change test must see it grow both ways.
- `compare: {with: reference}`: the learner's body against reference.json's at the same parameter values,
  by `inspect.compare` after inserting the reference (exported as STEP) into a copy of the design.
  Works headless; on the web it needs a copy (`document.export` → `document.import`) so the
  learner's design and undo history are untouched.
- The reviewer variant needs its own start design: `start: {…, reviewer:
  wrong/positions-not-constrained.json}` in the front matter. Reusing a wrong fixture as a start file
  is deliberate.
- Named dimensions (`length = 90` in a dimension's value) create user parameters, so the
  change test can only run on a saved design: `--param` on reference.json itself is refused
  (`no parameter 'length', and the script sets none`). The nightly run must `run --save` first,
  then `eval design.sc --param length=110`.
- No spec.svg yet; the drawing is described in words.
