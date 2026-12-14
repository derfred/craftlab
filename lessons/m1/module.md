---
id: m1
title: Sketching
level: L1
lessons: [gasket, slotted-plate, hex-flange, tray-pocket, cam-profile, dxf-trace]
---

Sketches that say what you mean: constraints and dimensions until nothing is left free, construction
geometry, slots, polygons, sketch patterns and mirror, projected edges and offsets, equation
curves, and a DXF made parametric. Every lesson ends in a simple extruded part, so the checker can
grade the sketch through the solid: its shape, the named dimensions, a change test, and whether
the sketch is fully constrained.

## Coming from another CAD tool

The solver works the way you know: geometry is blue while it can still move and turns dark when
it is fully constrained, and a constraint that would over-constrain is refused, not added. What
is different:

- **Inspect Sketch** (SKETCH tab) lists every point with whether it is still free, the remaining
  degrees of freedom and each closed region with its area. Use it instead of dragging to find
  what moves.
- **Name a dimension as you type it.** `length = 90` in a dimension's value box makes a user
  parameter `length` and drives the dimension from it. The change tests in this module use those
  names.
- Profiles are found automatically, islands included, and a feature remembers a region by the
  curves around it, not by where you clicked.
- A face you sketch on brings its edges into the sketch as linked geometry, so there is nothing
  to project for its outline.

## Lessons

| Lesson | MVP | Topics |
|---|---|---|
| `m1.gasket` | yes | constraints, dimensions, symmetry, named dimensions, Inspect Sketch (curriculum exercise) |
| `m1.slotted-plate` | yes | slots, mirror, construction axes (curriculum exercise) |
| `m1.hex-flange` | no | polygons, construction circles, circular sketch pattern with a count parameter |
| `m1.tray-pocket` | no | sketching on a face, projected edges, offset; text in the Stretch |
| `m1.cam-profile` | yes | equation curves, degrees vs radians; splines in the Stretch (curriculum exercise) |
| `m1.dxf-trace` | yes | DXF insert, auto-constrain, making an import parametric (curriculum exercise) |
