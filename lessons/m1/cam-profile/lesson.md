---
id: m1.cam-profile
title: An equation-driven cam
module: m1
level: L1
minutes: 25
skills: [equation curves, parametric form, degrees and radians, parameters in formulas]
requires: [m1.gasket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Draw a cam whose outline is a formula of two parameters, so a change of lift redraws the curve
exactly. It teaches equation curves and the one trap they have: angles.

## Coming from another CAD tool

An equation curve is a sketch curve defined by formulas, in explicit form (y of x) or parametric
form (x and y of t). The formulas use the design's expression language, so parameters go straight
in. The trap: in a new equation curve, `sin` and `cos` read a plain number as **degrees**, so a
full turn is `t` from 0 to 360, not to 2π.

## Spec

A 6 mm cam plate in the XY plane, its bore centred on the origin. The outline's distance from the
centre at angle t is

    r(t) = base_r + lift/2 − (lift/2)·cos t,   t from 0 to 360°

so it is `base_r` (20 mm) at t = 0, on +X, and `base_r + lift` (28 mm) at t = 180°, on −X. In
the centre a Ø10 bore.

(Drawing: top view, the egg-shaped outline, R20 on the right, R28 on the left, Ø10 bore; side
view 6 thick.)

| Parameter | Value | Drives |
|---|---|---|
| `base_r` | 20 mm | the smallest radius |
| `lift` | 8 mm | how much further out the largest radius is |
| `bore_d` | 10 mm | the bore |

Create `base_r` and `lift` in Parameters first (MANAGE › Parameters): a formula can use a
parameter but can't define one. The check changes `lift` to 12 mm and `base_r` to 25 mm on a copy
of your design.

## Hints

### Concept

In parametric form x(t) = r(t)·cos t and y(t) = r(t)·sin t, with r(t) written out in full both
times. With t running 0 to 360 the curve closes on itself and makes a profile with the bore as
its hole.

### Command

Equation Curve (SKETCH › CREATE). Form: Parametric. x(t): `(base_r + lift/2 - lift/2*cos(t)) *
cos(t)`, y(t): the same with `sin(t)` at the end. Start 0, End 360.

### Show me

[Watch the curve being entered](script:hint-equation)

## With the Assistant

```prompt
Add parameters base_r = 20 mm and lift = 8 mm. On XY, draw an equation curve in parametric form
for a cam: r(t) = base_r + lift/2 - lift/2*cos(t), x = r*cos(t), y = r*sin(t), t from 0 to 360
(degrees: the curve's trig reads plain numbers as degrees). Add a 10 mm bore at the origin with its
diameter named bore_d, and extrude 6 mm.
```

If the agent ends the range at `2*pi`, the curve stops after about 6 degrees and there is no
profile to extrude but the bore: the volume is 471 mm³. Ask it to read the curve's `closed` flag.

## Stretch

Draw the same cam with a **fit point spline** through the eight points r(t) at t = 0, 45, …,
315°, closed (periodic), in a second design, and compare its volume with the equation's. Which
way is it off, and why?

## Format notes

- The volume is not exact: the curve is fitted within 0.01 mm (the reply's `deviation` is
  0.00014 mm here) and the measured volume is 0.011% under the closed form. Tolerance 0.1%.
- wrong/end-in-radians.json builds without error: the curve is simply open (`closed: false`) and
  the extrude takes the only region left, the bore. No warning in eval's timeline. A check kind
  for "the sketch has a closed profile of about this area" (`sketch_profile`) catches it with a
  clearer label than the volume does.
- The Stretch isn't graded: a spline through eight points is not a fixed target.
