---
id: m6
title: Surfaces
level: L3
lessons:
  - walls-and-caps
  - ergonomic-handle
  - mouse-shell
  - blend-and-match
  - repair-import
  - offset-and-midsurface
---

Surface modelling: building shapes face by face when a solid feature can't describe them, and
turning the result back into a solid. The module covers surface extrude and loft, patch,
blend, trim and untrim, stitch, thicken, match, fair, offset and midsurface, and how to check a
freeform shape when no formula gives its volume: is it closed, are its seams smooth (Continuity
Analysis), and does it match a reference within a tolerance (Compare Bodies).

## Coming from another CAD tool

Surfaces here are bodies in their own right, next to solids in the Browser: a surface body is
marked open, has area and no volume, and Measure leaves it out of the totals. Stitch turns a set
of surfaces that close into a solid, and from then on solid features (fillet, shell) work on it.
Two habits to keep. Prefer sketch regions and sketch-driven surfaces over picks on edges when the
shape must follow parameters: a Patch on picked edges remembers points, not edges, on 0.59.0.
And read seams as numbers: Continuity Analysis names each seam's order (G0 to G4), so smoothness
is checked rather than judged from the shading.

## Lessons

| Lesson | Covers | MVP |
|---|---|---|
| walls-and-caps | surface extrude, patch, stitch; open versus closed; thicken (stretch) | yes |
| ergonomic-handle | surface loft, G1 patch caps, continuity, compare (exercise) | yes |
| mouse-shell | mutual trim, closing into a solid, fillet and shell after (exercise) | yes |
| blend-and-match | blend, match, fair (stretch), G2 seams, thicken | no |
| repair-import | untrim, rebuilding a face, stitch, automatic repair's limits (exercise) | no |
| offset-and-midsurface | midsurface, symmetric thicken, offset surface (stretch) | no |

Surface sweep and boundary surface appear only as stretch tasks (ergonomic-handle,
mouse-shell); they have no graded lesson of their own yet.
