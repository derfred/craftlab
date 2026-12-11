---
id: m1.hex-flange
title: A hexagonal flange with a hole pattern
module: m1
level: L1
minutes: 25
skills: [polygons, construction geometry, circular sketch pattern, a count as a parameter]
requires: [m1.gasket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Sketch a hexagonal flange with a ring of bolt holes on a construction circle, patterned in the
sketch with a count you can change. It teaches polygons, construction geometry and the circular
sketch pattern.

## Coming from another CAD tool

A polygon is drawn round a construction circle that the polygon keeps; dimension that circle
for the corner size, or two opposite sides for the size across flats. A sketch pattern is
associative: the copies follow the original and their count can be an expression, so
`n_holes = 6` typed into the count makes a parameter. Construction geometry (dashed) is left out
of profiles.

## Spec

A 4 mm flange in the XY plane, centred on the origin:

- A regular hexagon, 60 mm across the flats, with two flats horizontal (top and bottom).
- A Ø30 bore in the centre.
- Six Ø6 holes, evenly spaced on a 46 mm pitch circle, the first on the +X axis.

(Drawing: top view, the hexagon with 60 across flats, the Ø46 pitch circle dashed, Ø6 × 6
equally spaced, Ø30 bore; side view 4 thick.)

| Named dimension | Value | Drives |
|---|---|---|
| `flats` | 60 mm | the hexagon's size across flats |
| `bore_d` | 30 mm | the bore |
| `pcd` | 46 mm | the pitch circle (a construction circle) |
| `hole_d` | 6 mm | the bolt holes |
| `n_holes` | 6 | how many bolt holes (a plain number) |

The check changes `n_holes` to 3 and `flats` to 70 mm on a copy of your design.

## Hints

### Concept

Size the hexagon across its flats with one dimension between two opposite sides, and stop it
turning with Horizontal on a flat. Put the first hole's centre on the dashed pitch circle and
level with the origin; then the pattern needs only a count.

### Command

Inscribed Polygon (6 sides), Horizontal, Dimension (two opposite sides). Circle for the bore. A
second circle, then Construction (or tick Construction while drawing) for the pitch circle.
Circle for one hole, Coincident (its centre on the pitch circle), Horizontal (origin and its
centre). Circular Pattern (SKETCH tab), count `n_holes = 6`.

### Show me

[Watch the pattern being made with a named count](script:hint-pattern)

## With the Assistant

```prompt
Make a 4 mm flange on XY, centred on the origin: a regular hexagon 60 mm across the flats with
two flats horizontal, a Ø30 centre bore, and Ø6 bolt holes on a Ø46 construction circle, the first
on the +X axis, made with a circular sketch pattern. Name the dimensions flats, bore_d, pcd and
hole_d, and make the pattern count a parameter n_holes = 6. Leave the sketch fully constrained.
```

Check whether the agent sized the hexagon across flats or by its corners: both look the same
at 60 mm, and the `bigger` change test tells them apart.

## Stretch

Make the hole count follow the size: give `n_holes` the expression `floor(flats / 10 mm)`. At
`flats` = 70 mm you then get seven holes (verified: 8 cylindrical faces, 13,354.98 mm³).

## Format notes

- `n_holes` is unitless. Typed into a pattern's count as `n_holes = 6` it becomes a user
  parameter with value 6 (eval: `('6', 6.0)`), and `--param n_holes=3` works on the saved
  design.
- wrong/sized-by-corners.json shows why the change test is needed: its hexagon is sized by its
  support circle (radius 34.641), its volume is within 0.0001% of the reference, and at
  `flats` = 70 it comes out 140 mm across corners (47,416 mm³ instead of 13,468).
