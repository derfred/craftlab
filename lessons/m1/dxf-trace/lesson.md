---
id: m1.dxf-trace
title: Make an imported DXF parametric
module: m1
level: L1
minutes: 30
skills: [DXF insert, auto-constrain, dimensioning for design intent, Inspect Sketch]
requires: [m1.gasket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
assets: [bracket.dxf]       # provisional: a file the learner downloads and uses
---

## Goal

Bring a supplier's 2D outline in from DXF and turn it into a sketch you can change: constrained,
with the dimensions where the design needs them. Extruded, it must match the drawing exactly and
follow a change of length the way the spec says.

## Coming from another CAD tool

Insert DXF puts the drawing's lines, arcs and circles into a sketch as ordinary, unconstrained
geometry. **Auto Constrain** then adds what the geometry nearly has (coincident ends, horizontal
and vertical lines, tangent arcs) and, if you let it, dimensions everything from the origin. That
last part fixes the sketch but rarely says what you mean; this lesson is about the difference.

## Spec

Download [bracket.dxf](bracket.dxf) and insert it on the XY plane at the origin (millimetres). It
is an L-shaped plate outline with two holes:

- outline 80 mm long and 50 mm tall; the long arm 20 mm high, the upright arm 30 mm wide; an R10
  round in the inside corner;
- two Ø8 holes: one 15 mm from the left and 35 mm up, one 15 mm from the **right end** and 10 mm
  up.

Extrude it 5 mm. Your part must lie exactly on the drawing, and when `length` grows the right
hole must stay 15 mm from the right end.

(Drawing: the DXF itself; an image of it would be generated from bracket.dxf.)

| Named dimension | Value | Drives |
|---|---|---|
| `length` | 80 mm | the long arm's length, from the origin |
| `hole_d` | 8 mm | both holes |

The check compares your body with the reference twice: as drawn, and with `length` at 100 mm. It
also changes `hole_d` to 10 mm.

## Hints

### Concept

Constrain the imported curves in place, without dimensions, then add the dimensions yourself:
the right hole measured from the right edge, not from the origin. Inspect Sketch tells you when
nothing is left free.

### Command

INSERT › DXF (or drop the file on the view while a sketch is open). Edit the sketch, Auto
Constrain with **Add dimensions** off. Dimension, with `length = 80` on the bottom line and
`hole_d = 8` on one hole, Equal for the other hole. Extrude 5 mm.

### Show me

[Watch the import being constrained](script:hint-constrain)

## With the Assistant

Attach bracket.dxf to the message (a coding agent gets it by its path; an API model can't open a
DXF, so insert it yourself first and say so).

```prompt
The sketch Drawing holds an imported DXF outline. Make it fully constrained without moving
anything: add the constraints the geometry already has, then dimensions that keep the design
intent: the bottom edge named length (80 mm) from the origin, both holes Ø8 with the diameter
named hole_d, the right hole 15 mm from the right edge and 10 mm up. Then extrude it 5 mm.
```

Agents like Auto Constrain with dimensions on. The part then passes everything except the change
test against the reference.

## Stretch

Insert an SVG logo (INSERT › SVG) on the upright arm, 15 mm wide, and cut it 0.5 mm deep. SVG
paths come in as splines: look at what Inspect Sketch says about them.

## Format notes

- `assets:` (provisional): files that ship with the lesson for the learner to download or that
  the page offers to insert. The web app reads files from the browser's virtual file system, so
  the page has to put bracket.dxf there (or offer "Insert the DXF" as a page action).
- reference.json and the wrong fixtures carry the DXF inline (`sketch.insert_dxf {text}`), so the
  nightly run needs no file paths. That copy and bracket.dxf must stay identical; a build step
  could generate one from the other.
- The learner may constrain the imported sketch or trace it in a new one. `sketch: {of: features}`
  accepts both; a name-based check would not.
- `auto_constrain` with dimensions makes the sketch fully constrained (dof 0) with dimensions
  `d1`…`d11` measured from the origin. That passes every check except the change tests
  (wrong/auto-dimensions.json: 17,104.65 mm³ at length 100 instead of 14,104.65, and the compare
  finds 3 differing regions), which is the point of the lesson.
- The Stretch isn't graded (no SVG ships with the lesson yet).
