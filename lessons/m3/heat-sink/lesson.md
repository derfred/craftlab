---
id: m3.heat-sink
title: A heat sink whose fin count is a parameter
module: m3
level: L2
minutes: 25
skills: [box, extrude join from a face sketch, rectangular pattern, unitless count parameters, spacing as an expression]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model an extruded-fin heat sink where the number of fins is a parameter, and the fins always
fill the base edge to edge. The change test sets 12 fins instead of 8.

## Coming from another CAD tool

A pattern's quantity can be a parameter without a unit (`fins = 8`), and its spacing can be an
expression that uses it. That is all a "fill the width" pattern needs: no separate fit-to-length
option, and no copy of the count typed into a dialog.

## Spec

The drawing is described here (no spec.svg yet).

- **Base:** 60 × 50 × 5 mm, centred on the origin in X and Y, standing on z = 0.
- **Fins:** 8 fins, 2 mm thick, 25 mm tall above the base, running the full 50 mm depth (along
  Y). The outer faces of the first and last fin are flush with the base's ends (x = ±30), and the
  fins are evenly spaced between them.
- **Material:** aluminium.

| Parameter | Value | Drives |
|---|---|---|
| `width` | 60 mm | the base along X; the fins spread to fill it |
| `depth` | 50 mm | the base and the fins along Y |
| `base_t` | 5 mm | the base's thickness |
| `fin_t` | 2 mm | each fin's thickness |
| `fin_h` | 25 mm | the fins' height above the base |
| `fins` | 8 (no unit) | the number of fins |

The check also rebuilds a copy with `fins` = 12 and one with `width` = 80 mm.

## Hints

### Concept

Make the base, then one fin at the left end, then pattern the fin along X. The pitch from one
fin to the next is the free width divided by the gaps: `(width - fin_t) / (fins - 1)`.

### Command

Box (Create group) for the base; a Sketch on its top face with a rectangle, Extrude (Join) for
the first fin; Rectangular Pattern (Arrange panel, Object Type: Features) with Quantity `fins`.
Create `fins` in Change Parameters with the unit left empty.

### Show me

[Watch the fin pattern set up with expressions](script:hint-pattern)

## With the Assistant

```prompt
Build an aluminium heat sink: a 60 × 50 × 5 mm base centred on the origin, and 8 fins 2 mm thick
and 25 mm tall along the 50 mm side, the outer fins flush with the base ends and the rest evenly
spaced. Use the parameters width, depth, base_t, fin_t, fin_h and fins (a count without a unit),
and make the fins follow fins and width.
```

Then run the check. Agents often compute the pitch once (8.29 mm) and type it; the 12-fin
change test then pushes fins off the end of the base. If it does, show the agent the failing
check and ask for the pitch as an expression.

## Stretch

Taper the fins: 2 mm at the root, 1 mm at the tip (a new parameter `fin_tip`). Sketch one fin's
cross-section as a trapezoid on the front face and extrude it through `depth`, then pattern it as
before. The check's stretch set expects 30,000 mm³ and still passes the 12-fin change test.

## Format notes

- **New check kind `faces`** (the logical face count from `measure`): it gives the fin count
  away exactly (4·fins + 2), which is a cheap, exact check for "the pattern made the right number
  of copies".
- **A reference for the stretch.** The format has no place for a stretch solution; added a
  provisional `stretch-reference.json` and listed it under `fixtures` with `{passes: stretch}`.
- **Draft not used.** A Draft on the fins' sides picks faces by point, so fins added by the change
  test would stay square; the trapezoid sketch is the robust way, and the lesson says so. Draft
  itself is left to M5 (draft analysis) and M7 (plastic parts).
