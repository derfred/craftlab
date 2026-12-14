---
id: m2.three-change-tests
title: A flange that survives three changes
module: m2
level: L2
minutes: 30
skills: [derived values, unitless count parameters, planning for change]
requires: [m2.parametric-plate, m2.named-features]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant, reviewer]
---

## Goal

Model a round flange that rebuilds correctly when its size, its number of bolt holes and its
thickness change. Before you start, decide what each dimension depends on; that decision, not
the modelling, is what this lesson grades.

## Coming from another CAD tool

The habits carry over: a derived value is an expression, and a count is a parameter without a
unit. Two things to know here. A parameter added with no unit is a length, so give a count an
empty unit (in the Parameters dialog, clear the Unit cell) or the pattern refuses it. And
nothing stops a count going to 0 or 2.5 when someone changes it: write the allowed range in the
parameter's comment, which shows in the Parameters dialog.

## Spec

A flat ring, outside diameter 80 mm, bore 30 mm, 8 mm thick, lying on the XY plane and centred
on the origin. Four 6.6 mm holes go through it on a bolt circle halfway between the bore and
the rim, the first one on the +X axis.

| Parameter | Value | Drives |
|---|---|---|
| `od` | 80 mm | the outside diameter |
| `bore_d` | 30 mm | the bore |
| `t` | 8 mm | the thickness; the bolt holes stay through |
| `n` | 4 (no unit) | the number of bolt holes, evenly spaced |
| `hole_d` | 6.6 mm | the bolt holes' diameter |

The bolt circle diameter is not in the table: work it out from `od` and `bore_d` (as an
expression, or a parameter of your own such as `bcd`).

Drawing: not drawn yet; a top view with the two diameters, the bolt circle as a centre line and
one hole dimensioned, and a side view with the thickness.

The check makes three changes, one at a time, on copies of your design:

1. `od` 80 → 100 mm: the bolt circle moves out to stay halfway (65 mm).
2. `n` 4 → 6: six holes, evenly spaced.
3. `t` 8 → 12 mm: the holes still go right through.

## Hints

### Concept

Write down what moves when each parameter changes before you model anything. The bolt circle
depends on two parameters, so its radius is `(od + bore_d) / 4`. A hole that should go through
at any thickness needs Through All, or a depth of `t`.

### Command

A sketch with two concentric circles, extruded, gives the ring. Hole for one bolt hole, then
Circular Pattern (Pattern group) on the Z axis with `n` as the count.

### Show me

[Watch the count parameter being added without a unit](script:hint-count) ·
[Watch the hole being placed on the bolt circle](script:hint-bolt-circle)

## With the Assistant

Give the Assistant the spec and see whether its flange survives the three changes.

```prompt
Build a flange centred on the origin, lying on XY: outside diameter od = 80 mm, bore
bore_d = 30 mm, thickness t = 8 mm. n = 4 bolt holes (a count, no unit) of hole_d = 6.6 mm on a
bolt circle halfway between the bore and the rim, the first on +X. Drive everything from those
parameters so the design rebuilds correctly when od, n or t change.
```

Run the check. The usual miss is the bolt circle: an agent works out 55 mm and types it. The
volume doesn't change when `od` does, so only the comparison with the reference catches it.

## Agent as reviewer

Build the flange yourself, then ask the Assistant to look for what would break.

```prompt
Review this flange for design intent. For each of od, n and t, say what should happen when it
changes, try it with check_parameters (don't keep the change), and report anything that doesn't
follow. Don't change the design.
```

Compare its findings with the check. If the check passes and the agent still reports problems,
read them: it may have tried values outside the ranges in your comments (n = 1, od smaller than
the bore). Those aren't graded here; they are what configuration rules are for (lesson
m2.config-rules).

## Stretch

Add `bolt_angle`, the angle of the first hole from +X (default 0°), and make the hole pattern
follow it.

## Format notes

- `compare: {with: reference}` inside a change test's `expect` (see m2.named-features): needed because a
  bolt circle typed as 55 mm keeps the volume right at `od = 100 mm`.
- The `reviewer` variant has no graded answer here; the agent's review is compared by the learner
  with the check's own result. If the format wants every variant graded, this needs either a
  structured answer (as in A4) or a `graded: false` flag on the variant.
- `parameters: {unit: {n: ""}}`: a parameter's unit, from `parameters.list`
  (`unit`). A count added as a length still patterns at 4 in some fields and is refused in others,
  so the unit is worth its own line.
- `bbox` in the `{min, max}` form: the spec fixes where the part sits, so the box is checked in
  place rather than as sizes with `orientation: any`.
- Advice condition `parameters: {ranges: {n: none}}` (n's comment states no range): reads
  `comment` from `parameters.list`.
