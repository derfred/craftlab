---
id: m8.four-bar-linkage
title: A four-bar linkage and its coupler curve
module: m8
level: L3
minutes: 45
skills: [closed loop of joints, degrees of freedom, motion study, motion trace]
requires: [m8.hinged-lid]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Build a crank-rocker four-bar linkage, turn the crank a full turn in a motion study, and keep
the path of a point on the coupler as a curve. The check compares that path with one worked out
by hand: it only matches if every pin is in the right place and the loop closes.

## Coming from another CAD tool

A closed loop is just one joint more than an open chain: four revolute pins, each joining two
links. The fourth pin, the one that closes the loop, is where mistakes show: if its origins
disagree with what the other three joints say, SolidCraft lists it under **conflicts** and the
loop will not move. Make that joint last, on its own, and read the joint list after it. A motion
study keys only the joint you drive; the others follow the loop.

## Spec

![The linkage seen from above, with pivots and lengths](spec.svg)

All four links lie flat, parallel to the XY plane, each 5 mm thick, as slots (rounded ends) with
a 5 mm hole at each pivot. Pivots, in the pose you model (the crank at 36.87° to the ground
line):

| Pivot | Point (x, y) | Joins |
|---|---|---|
| A | (0, 0) | Frame and Crank |
| D | (80, 0) | Frame and Rocker |
| B | (24, 18) | Crank and Coupler |
| C | (80, 60) | Rocker and Coupler |

| Link (component) | Pivots | Length | Width | z |
|---|---|---|---|---|
| `Frame` (grounded) | A–D | 80 | 12 | 0–5 |
| `Crank` | A–B | 30 | 10 | 5–10 |
| `Rocker` | D–C | 60 | 10 | 10–15 |
| `Coupler` | B–C | 70 | 10 | 15–20 |

Joints, all revolute about Z: `Crank pin` (A), `Rocker pin` (D), `Crank-coupler pin` (B) and
`Rocker-coupler pin` (C). A motion study `Crank turn` turns `Crank pin` from 0 to 360 degrees
over 36 steps. Keep the trace of the coupler point P = (40, 55) on the coupler's top face
(z = 20) as a sketch named `Coupler path`.

P lies 20 mm off the middle of B–C, on the side away from the frame.

## Hints

### Concept

Model the four links where they sit, each in its own component, and ground the frame. Join the
open chain first (A, D, B), then close the loop at C in a separate step and look at the joint
list: no conflicts, and one degree of freedom left for each moving link. 30 + 80 ≤ 70 + 60, so
the crank turns all the way round.

### Command

Slots in four sketches (Create › Slot, centre to centre), each extruded 5 mm as a new body.
Assemble › New Component, Move Bodies, Ground. Assemble › As-Built Joint (Revolute, on the pin's
hole) four times, since the links already sit where they belong. Assemble › Motion Study, then
Motion Trace, and OK keeps the trace.

### Show me

[Watch the loop being closed](script:hint-close-loop) ·
[Watch the study and the trace](script:hint-trace)

## With the Assistant

The agent variant of this lesson is its own lesson, `a8.agent-four-bar`, with the same check.

```prompt
Build the four-bar linkage in this lesson's spec: four slot-shaped links in components Frame,
Crank, Rocker and Coupler, Frame grounded, revolute joints Crank pin, Rocker pin,
Crank-coupler pin and Rocker-coupler pin, a motion study Crank turn (Crank pin 0 to 360 degrees
over 36 steps), and the trace of coupler point (40, 55, 20) kept as the sketch Coupler path.
```

## Stretch

Make the coupler a triangular plate with P as its third corner, and add a second study that
rocks the crank between 0 and 90 degrees only. The path check is unchanged.

## Format notes

- `trace` with `path:` compares a traced path to a list of reference points (see check.yaml). The
  reference points are in the file because they were computed by hand (closed form); a
  `path_from: reference.json` alternative would compare against the reference design's own
  trace instead, for curves with no closed form.
- `compare: ordered` compares point by point; `compare: shape` (proposed, not used here) would
  allow another start point or direction, using the larger of the two one-sided Hausdorff
  distances.
- The check traces a world point "where it is now". That only names the right coupler point if
  the learner modelled the pose in the spec, which the spec requires. A trace point given in the
  component's own coordinates (`point_in: Coupler`) would remove that dependence; SolidCraft's
  `motion.trace` takes world points only.
- No parameter change test: the joint origins here are world points, which do not follow
  parameters. A joint origin on a hole (`circle`) should follow its hole, but on 0.59.0 a
  circle origin on the turned crank was refused ("joint origin: no cylindrical face there") at
  every point tried, so the lesson grades motion instead. `m8.cam-follower` has a change test.
