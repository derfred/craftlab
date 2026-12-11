---
id: m3.wall-hook
title: A wall hook from a loft and a pipe
module: m3
level: L2
minutes: 30
skills: [loft between two sketches, pipe along a sketched path, combine (join), path dimensions as expressions]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: blank
variants: [by-hand]
---

## Goal

Model a printed wall hook: a tapered base plate made as a loft, a round rod bent into a J made
with Pipe along a sketched path, the two joined into one body with Combine. The hook's reach and
bend follow parameters.

## Coming from another CAD tool

Loft and Pipe work as you know them. Pipe is the quick form of a sweep for a round section: a
path and a diameter, no profile sketch. Each feature can make a **New Body**; Combine then
joins (or cuts, or intersects) bodies explicitly, which is how you keep a part in separate
pieces while you work and join it at the end.

## Spec

The drawing is described here (no spec.svg yet).

- **Base plate:** 6 mm thick on z = 0 (the wall side). Its back face is 50 × 30 mm, its front
  face (z = 6) 44 × 24 mm, both centred on the origin: every side tapers 3 mm inwards.
- **Rod:** Ø8 mm. Its centre line starts at the middle of the plate's front face, runs 30 mm
  straight out along +Z, turns through a 180° arc of radius 10 mm towards +Y, and comes back
  10 mm towards the wall: a J in the YZ plane.
- **Screw holes:** two Ø4.5 mm through holes in the plate at x = ±17 mm, y = 0.
- **One body**, in PLA.

| Parameter | Value | Drives |
|---|---|---|
| `reach` | 30 mm | the straight run out from the plate |
| `hook_r` | 10 mm | the bend's centre-line radius |
| `tip` | 10 mm | the straight run back towards the wall |
| `rod_d` | 8 mm | the rod's diameter |

The plate's sizes are fixed numbers in this lesson. The check rebuilds a copy with `reach` =
40 mm and one with `hook_r` = 12 mm.

## Hints

### Concept

Two rectangles on two parallel sketch planes, 6 mm apart, lofted, give the tapered plate. The
rod's path is one sketch on YZ: a line, a tangent arc and a line, with their lengths and the arc's
radius dimensioned with the parameters. Pipe it as a new body, then Combine (Join) it into the
plate.

A box with a 3° Draft on its four sides would make a similar plate; the loft gives the exact 3 mm
taper the spec asks for without working out the angle.

### Command

Sketch ×2 (XY, then XY offset 6), Loft, Sketch on YZ (Line, Tangent Arc, Line), Pipe (New Body),
Combine (Join), Hole, Mirror, Physical Material.

### Show me

[Watch the plate lofted](script:hint-loft) · [Watch the rod piped and joined](script:hint-pipe)

## Stretch

Round the rod's tip into a hemisphere (a Ø8 sphere at the path's end, joined), so nothing snags.

## Format notes

- **Not MVP.** Covers loft, pipe (a sweep) and combine, which the MVP exercises don't. No
  Assistant variant: the path sketch is the hard part for agents (plane orientation), which A3
  covers.
- **Exact by Pappus.** A pipe's volume is the section times the centre line's length when the
  bend radius exceeds the rod's radius, so the targets are exact by hand. The loft between two
  rectangles is a prismatoid (h/6·(A₁ + 4·Aₘ + A₂)).
- **Stretch ungraded.** The hemisphere tip wasn't built here; no stretch check set.
