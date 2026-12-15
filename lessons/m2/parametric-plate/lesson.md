---
id: m2.parametric-plate
title: A plate that follows its parameters
module: m2
level: L1
minutes: 20
skills: [user parameters, expressions in dialog fields, the change test]
requires: [m0.first-look]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a mounting plate whose size and hole come from named parameters, so that changing a value
rebuilds it correctly. This is the habit every later lesson's change test grades.

## Coming from another CAD tool

User parameters work as in other history-based tools: a named value, usable in any field that
takes a number. Two things differ. Any dialog field takes an expression (`width / 2`), not only
sketch dimensions. And the Parameters dialog shows **Used by** for each one, so you can see a
parameter that drives nothing.

## Spec

![Top and side view of the plate](spec.svg)

A rectangular plate, 60 × 40 mm and 8 mm thick, with one 12 mm through hole in its centre.

| Parameter | Value | Drives |
|---|---|---|
| `width` | 60 mm | the plate's length |
| `depth` | 40 mm | the other side |
| `thickness` | 8 mm | the plate's thickness, and the hole's depth |
| `hole_d` | 12 mm | the hole's diameter; the hole stays centred |

The check also changes `width` to 80 mm and `hole_d` to 16 mm on a copy of your design, and
expects the plate to come out right both times.

## Hints

### Concept

Create the four parameters first (Change Parameters), then type their names wherever a value
goes. A centred hole stays centred only if its position is an expression like `width / 2`.

### Command

Box (Create group) for the plate, Hole for the hole. A sketch with a rectangle and a circle,
extruded, works just as well.

### Show me

[Watch the parameters being set up](script:hint-parameters) ·
[Watch the hole being placed with expressions](script:hint-hole)

## With the Assistant

Ask the Assistant to build the same plate. Most agents type numbers unless they are told not to,
and the change test will catch it.

```prompt
Build a 60 × 40 × 8 mm plate with a 12 mm through hole in its centre. Use the user parameters
width, depth, thickness and hole_d, and drive every size and the hole's position from them.
```

Run the check on the result. If a change test fails, open the History and look at the Hole:
an agent often types `30` where `width / 2` belongs. Tell it what you found and ask it to fix
that, rather than fixing it yourself.

## Stretch

Add `margin` (8 mm) and four corner holes whose positions follow `width`, `depth` and `margin`.
