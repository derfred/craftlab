---
id: m5.interference
title: Find the interference in an assembly
module: m5
level: L2
minutes: 25
skills: [Interference, Clearance, contact versus interference, fixing a fit with parameters]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Find the two places where the parts of a small shaft assembly overlap, and fix both through the
design's parameters. You learn Interference and Clearance, and that touching parts are not a
problem but overlapping ones are.

## Coming from another CAD tool

**Interference** (Inspect) lists each pair of bodies that share volume, with the overlap's volume
and where it is. Bodies that only touch, such as a block standing on a base or a pulley bored line
to line for its shaft, are not listed. **Clearance** measures the gap between pairs of bodies and
lists those closer than a distance you give. Both work in the assembly's positions and change
nothing.

## Spec

The start file is a base with two bearing blocks, a shaft through their bores and a pulley on the
shaft, each its own component. The intended fits:

| Parts | Fit |
|---|---|
| Shaft in Block A and Block B | clearance: bore `bore_d` = `shaft_d` + 0.2 mm, in both blocks |
| Pulley on Shaft | line to line (pulley bore = `shaft_d`): contact, allowed |
| Blocks on Base | standing on it: contact, allowed |
| Pulley and Base | at least 2 mm apart |

Find what breaks these and fix it, keeping the shaft height (`shaft_z`) and the blocks as they are.
The pulley gets the largest diameter that keeps the 2 mm gap.

| Parameter | Value | Drives |
|---|---|---|
| `shaft_d` | 10 mm | shaft diameter, pulley bore |
| `bore_d` | 10.2 mm | bearing bores (both blocks, once fixed) |
| `shaft_z` | 30 mm | shaft centre height above the bottom of the base (base 10 mm thick) |
| `pulley_d` | 50 mm | pulley outside diameter: change it |

The check also changes `bore_d` to 10.4 mm and expects both blocks to follow.

## Hints

### Concept

Run Interference first and read the pairs and the overlap volumes. A small overlap all along a
shaft is a fit that is wrong by a fraction of a millimetre; a large one in a single place is
two parts in each other's way. For the pulley: its rim may come no lower than 2 mm above the base's
top face.

### Command

**Interference** (Inspect, Check), all bodies, then **Compute**. Double-click the feature that cuts
Block B's bore and look at its diameter. **Change Parameters** for `pulley_d`. Interference again
with Pulley and Base picked and a **Clearance** of 5 mm to see the gap.

### Show me

[Watch Interference find both overlaps](script:hint-interference) ·
[Watch Clearance measure the pulley's gap](script:hint-clearance)

## With the Assistant

```prompt
Check this assembly for interference and for clearance between Pulley and Base. The shaft must
run in both bearing bores (bore_d), the pulley must stay at least 2 mm above the base, and
shaft_z and the blocks stay as they are. Report each overlap with its volume and cause, fix them
through the parameters and the features that ignore them, and run both checks again.
```

A good answer finds the 62.2 mm³ overlap along Block B's bore (a typed 9.8 mm instead of
`bore_d`) and the 817.5 mm³ one under the pulley, and sets `pulley_d` to 36 mm. Watch for an agent
that "fixes" the bore by shrinking the shaft.

## Format notes

- **Check kinds `interference` and `clearance`** (provisional): `inspect.interference` (`count`)
  and `inspect.clearance` with `pairs` (`near[].distance_mm`); both read-only and headless.
- **`body_volumes`** (provisional, see m4.linked-parts) for the change test: the two blocks' bores
  only show in their own bodies' volumes.
- Components are made with `component.from_bodies` at the end of start.json, so the learner sees
  an assembly; the bodies keep their names, which the checks use.
