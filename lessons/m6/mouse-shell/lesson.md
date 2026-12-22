---
id: m6.mouse-shell
title: A mouse-style shell
module: m6
level: L3
minutes: 60
skills: [trimming surfaces against each other, closing surfaces into a solid, fillet and shell after stitching]
requires: [m6.walls-and-caps, m3.bottle]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model the shell of a computer mouse: an elliptical footprint, a curved top, a rounded top edge
and a 2 mm wall. You build the outside from two surfaces that cut each other, close it into a
solid, and only then use solid features (fillet, shell) on it.

## Coming from another CAD tool

The workflow is the familiar one: side surface, top surface, trim them against each other,
cap, sew, then treat the result as a solid. Here Trim does the mutual trim in one feature: give
it the other surface in **Other surface (mutual trim)**, a point on the piece to keep of each, and
tick **Stitch the kept pieces** to sew them together. After that the body behaves like any solid: Fillet and Shell work
on it, but Shell refuses bodies with lofted or swept faces, so make the top an extruded curve.

## Spec

All in mm, bottom on the XY plane, centred on the origin, length along X.

- **Footprint:** an ellipse `L` × `W` (110 × 62), centre pinned to the origin.
- **Sides:** that ellipse surface-extruded 50 mm up (taller than the part, so the top can cut it).
- **Top:** a fit-point spline in the XZ plane through (x, z) = (−65, 18), (−30, 34), (10, 38),
  (45, 28), (65, 20), surface-extruded 80 mm symmetric about XZ (so across Y).
- Trim the sides and the top against each other, keeping the sides below and the top inside,
  stitched together. Patch the bottom from the footprint sketch and stitch it on: one closed
  solid named `Mouse`.
- Fillet the edge between top and sides with radius `edge_r` (6 mm).
- Shell from the bottom face, wall `wall` (2 mm).

| Parameter | Value | Drives |
|---|---|---|
| `L` | 110 mm | the footprint's length |
| `W` | 62 mm | the footprint's width |
| `edge_r` | 6 mm | the top edge's fillet |
| `wall` | 2 mm | the shell's wall |

The check changes `L` to 120 mm on a copy and compares the result with the reference built at
120 mm.

Drawing: top view of the footprint, side view of the crown spline with its five points.
(spec.svg not drawn yet.)

## Hints

### Concept

Make each surface larger than it needs to be, then let them cut each other. The trim leaves an
open body (no bottom); a patch from the footprint sketch closes it. Check that Measure shows a
volume before you fillet: a fillet or a shell on an open body does not work.

### Command

Surface tab: **Surface Extrude** twice (closed ellipse; open spline with Symmetric), **Trim**
with the top in Other surface (mutual trim) and Stitch the kept pieces ticked, **Patch** on the footprint sketch's region, **Stitch**.
Then Solid features: **Fillet** on the top edge, **Shell** removing the bottom face.

### Show me

[Watch the mutual trim](script:hint-trim) ·
[Watch the bottom closed and the shell made](script:hint-close)

## With the Assistant

```prompt
Build a computer-mouse shell from surfaces. Parameters L = 110 mm, W = 62 mm, edge_r = 6 mm,
wall = 2 mm. Footprint: an ellipse L × W on XY centred on the origin (pin its centre),
surface-extruded 50 mm. Top: a fit-point spline in XZ through (x, z) = (−65, 18), (−30, 34),
(10, 38), (45, 28), (65, 20), surface-extruded 80 mm symmetric. Trim the two against each other
keeping the sides below the top and the top inside the sides, stitched. Patch the bottom from
the footprint sketch, stitch it into one solid named Mouse, fillet the top edge with edge_r and
shell 2 mm (wall) from the bottom face.
```

Look at the timeline afterwards: a mouse built by a solid Extrude cut by a surface also passes
the shape checks, but the advice item will say so. If the shell fails, ask what the top surface
was made with: Shell refuses lofted and swept faces.

## Stretch

Replace the extruded top by a **Boundary Surface** through the crown spline and two side curves,
so the top also curves across Y. Shell then refuses it; use **Thicken** on the trimmed surfaces
instead. Not graded.

## Format notes

- `compare` and `closed` as in m6.ergonomic-handle.
- The volume target is measured; see its sanity bound.
- The change test on `L` warns on 0.59.0 (`edge … was found by geometry, not exact history;
  check it` on the fillet) but builds. The check treats a warning as clean; the format should
  say whether `rebuild: clean` allows warnings. Provisional: `rebuild: clean` means no errors,
  `rebuild: no_warnings` would be stricter.
- `W` is not change-tested: W = 66 mm rebuilds cleanly on 0.59.0, but it tests the same
  thing as `L`. One change test keeps the check fast (each one rebuilds a copy).
