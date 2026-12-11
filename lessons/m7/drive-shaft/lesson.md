---
id: m7.drive-shaft
title: A drive shaft with a splined end and a timing pulley
module: m7
level: L3
minutes: 30
skills: [stepped shaft, involute shaft spline, pulley from library, place a component, interference check]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a stepped drive shaft. One end is cut with an involute spline to drive a hub. The other end
is a journal that carries a GT2 timing pulley from the library. The pulley must follow its
journal when the journal changes length.

## Coming from another CAD tool

**Shaft Spline** cuts a standard spline into a cylindrical face. You pick the face and the end the
spline starts from, and give the type, the number of teeth and the module. Its result gives the
figures a drawing needs, such as the pitch, major and minor diameters and the play. **Insert
Pulley** adds a library pulley as a component at the origin, and you then move that component
into place. Move it by a parameter, not a typed number. A moved component remembers the
expression it was moved by.

## Spec

All on the Z axis:

- **Body:** a cylinder Ø`body_d` (25 mm), `body_l` (60 mm) long, from z = 0 up, a new body
  `Shaft`.
- **Spline end:** Ø19 mm, `spline_l` (25 mm) long, on top of the body, joined.
- **Journal:** Ø8 mm, `journal_l` (15 mm) long, below the body, joined.
- **Spline:** involute, 18 teeth, module 1, the full `spline_l` long, starting from the shaft's
  end. Side clearance 0.05 mm, tip clearance 0.2 mm.
- **Pulley:** GT2, 20 teeth, bore 8 mm, from the library. Move it down by `journal_l`, so that it
  sits at the journal's end.

| Parameter | Value | Drives |
|---|---|---|
| `body_d` | 25 mm | the body's diameter |
| `body_l` | 60 mm | the body's length, and where the spline end starts |
| `spline_l` | 25 mm | the spline end's length and the spline's length |
| `journal_l` | 15 mm | the journal's length, and where the pulley sits |

The check makes a copy with each of `body_l`, `spline_l` and `journal_l` changed. The spline must
stay the full length of its end, and the pulley must stay at the journal's end.

Drawing: the shaft in side view with the pulley, and a section through the spline. (spec.svg not
drawn yet.)

## Hints

### Concept

The plain parts come straight from the formula: π/4 · 25² · 60 + π/4 · 8² · 15 = 30,206.4 mm³.
The splined end is less than a full Ø19 cylinder (283.5 mm² of section) but more than its minor
diameter (16.3 mm, 208.7 mm²). Make an estimate before you look, then read the Shaft Spline's
result for its pitch diameter. For an involute spline that is the number of teeth times the
module.

### Command

Solid tab: **Cylinder** (three times, the second and third joined), **Shaft Spline** (pick the Ø19
face, then the end face), and **Insert Pulley**. Then **Move** the pulley's occurrence, and run
**Interference** with both bodies.

### Show me

[Watch the spline](script:hint-spline) ·
[Watch the pulley placed](script:hint-pulley)

## With the Assistant

```prompt
A drive shaft on the Z axis. Parameters body_d = 25 mm, body_l = 60 mm, spline_l = 25 mm,
journal_l = 15 mm. A cylinder Ø body_d, body_l long from z = 0, new body Shaft. Join a Ø19 mm
cylinder spline_l long on top, and a Ø8 mm cylinder journal_l long below. Cut an involute shaft
spline into the Ø19 end: 18 teeth, module 1, spline_l long from the top end, side clearance
0.05 mm, tip clearance 0.2 mm. Insert a GT2 pulley, 20 teeth, bore 8 mm, and move it down by
journal_l (the parameter, not the number). Check the shaft and pulley for interference, and give
me the spline's pitch, major and minor diameters.
```

Then change `journal_l` to 20 mm yourself and look at the pulley. If it stayed where it was, the
move was typed as a number.

## Stretch

Add a second, 16-tooth GT2 pulley on a parallel shaft 60 mm away, and work out the length of a
closed belt around the two pulleys from their pitch diameters. Not graded.

## Format notes

- `history: {feature: {command, params, result}}` (the item's `tol` applies to the result). It reads the stored parameters and the
  reported result of the first feature made by that command (`shaft_spline.insert`,
  `pulley.insert`). It is read-only, from the timeline. The result values (pitch diameter and so
  on) are what the command returned when the reference was run on 0.59.0.
- `body: {created_by: pulley.insert}` selects the pulley's body. It is called `Body1`, inside an
  occurrence called `Pulley`.
- The shaft's volume is measured, because the spline's tooth form has no simple closed form. The
  plain cylinders are closed form, and the change tests for `body_l` and `journal_l` add exact
  cylinder volumes.
- The pulley's placement and its clearance are two items (`pulley-placed`, a placed `bbox`, and
  `pulley-clear`, an `interference`): one kind per item.
