---
id: m5
title: Inspect and verify
level: L2
lessons:
  - measure-and-section
  - target-mass
  - interference
  - draft-for-moulding
  - millable-pocket
  - smooth-blend
---

## What this module teaches

How to find out whether a design is right without trusting your eyes: measuring, sections,
materials and mass, interference and clearance between parts, draft for moulding, checking that a
part can be milled with the cutters a shop has, comparing two versions of a body, and the
curvature, zebra and continuity analyses for smooth blends. Each lesson ends with a design that
passes a measurable check, which is also how the course's own checker works.

## Coming from another CAD tool

The analyses are the ones you know, under **Inspect**. What is different:

- **Analyses are read-only.** Measure, Interference, Clearance, Compare Bodies and Check
  Machinability change nothing in the design. Draft, Zebra, Curvature, Thickness and Accessibility
  shade the view, one at a time; turning one on turns the previous one off.
- **Mass needs a material.** Every body starts in the *Default* material (1.29 g/cm³). Mass
  values mean nothing until you assign the real one (**Physical Material**).
- **Contact is not interference.** Bodies that touch, or a pin that fits its hole line to line,
  are not reported. Only shared volume is.
- **Numbers, not colours.** Several shading analyses have a numeric twin: Continuity Analysis
  reports each seam's order (G0 to G4), Check Machinability lists each corner a cutter can't
  reach, Interference gives the overlap volume. The checks in this module use those numbers.

## Lessons

| Lesson | Level | Graded on |
|---|---|---|
| Measure what you can't see | L2 | answers recorded as parameters; design unchanged |
| Hit a target mass in aluminium | L2 | material, mass, unchanged sizes |
| Find the interference in an assembly | L2 | no interference, clearance, change test |
| Check a part's draft for moulding | L2 | draft of every side face, shape, change test |
| Make a pocket millable | L2 | machinability report, shape, change test |
| A blend without a kink | L2 | seam continuity, shape, change test |

**MVP of this module:** the curriculum's three exercises: *Hit a target mass in aluminium*,
*Find the interference in an assembly* and *Check a part's draft for moulding*.
