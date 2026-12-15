---
id: m3.compression-spring
title: A compression spring with ground ends
module: m3
level: L2
minutes: 20
skills: [coil, a count parameter for turns, cut extrudes on offset planes that follow parameters]
requires: [m3.heat-sink]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a steel compression spring with the Coil feature, and grind its ends flat so it stands
square. The free length must follow the number of coils and the pitch.

## Coming from another CAD tool

Coil makes the helix and its wire in one feature: you give the mean diameter, two of turns,
height and pitch, and the wire's section. It has no closed or ground ends; you make those with
ordinary features, here two cuts whose sketch planes sit at heights given by expressions.

## Spec

The drawing is described here (no spec.svg yet).

- **Coil:** mean diameter 20 mm, round wire Ø2 mm, pitch 6 mm, 8 turns, right-handed, its axis on
  Z and its centre line starting at the origin.
- **Ends:** plain ends, ground: everything below z = 0 and above z = 48 (8 turns × 6 mm) is cut
  away, so the spring stands 48 mm tall on two flat faces.
- **Outside diameter:** 22 mm (mean diameter plus the wire).
- **Material:** steel.

| Parameter | Value | Drives |
|---|---|---|
| `mean_d` | 20 mm | the coil's mean diameter |
| `wire_d` | 2 mm | the wire |
| `pitch` | 6 mm | the distance between turns |
| `coils` | 8 (no unit) | the number of turns; the free length is `coils * pitch` |

The check also rebuilds a copy with `coils` = 10 (60 mm long) and one with `mean_d` = 24 mm.

## Hints

### Concept

Coil with Revolutions and Pitch given (not Height), so the length follows both. For the ends,
sketch a rectangle bigger than the spring on the XY plane and cut downwards by `wire_d`; then a
second sketch on a plane offset by `coils * pitch` and cut upwards.

### Command

Coil (Create group: Diameter `mean_d`, Revolutions `coils`, Pitch `pitch`, Section Circular,
Section Size `wire_d`), Sketch on XY + Extrude (Cut, Reverse), Sketch on XY with Offset
`coils * pitch` + Extrude (Cut), Physical Material.

### Show me

[Watch the coil](script:hint-coil) · [Watch the ends ground flat](script:hint-grind)

## With the Assistant

```prompt
Make a steel compression spring: coil with mean diameter 20 mm, wire 2 mm, pitch 6 mm, 8 turns,
axis Z, starting at the origin. Grind both ends flat: cut away everything below z = 0 and above
z = coils * pitch. Use the parameters mean_d, wire_d, pitch and coils (a count without a unit),
and make the top cut's plane follow coils and pitch.
```

Watch for a Coil given Height 48 instead of Revolutions: it builds the same spring, and the
10-coil change test then still gives 48 mm.

## Stretch

Close the ends as a real spring maker would: the last turn at each end at a pitch equal to the
wire, then ground. Coil has one pitch per feature, so this takes three coils joined end to end
(see Format notes: not graded yet).

## Format notes

- **Coil volume has a closed form.** Coil sweeps its section in a plane through the axis, so
  Pappus gives the plain coil exactly: π·(d/2)²·π·D·n = 1579.137 mm³, which `eval` reproduces
  to the last digit. The ground ends are measured (−13.965 mm³) with a bound.
- **Stretch ungraded.** Three joined coils of different pitch were not tried; the stretch has
  no check set until someone verifies it builds. A `stretch: {graded: false}` flag would say
  that explicitly; used prose instead.
