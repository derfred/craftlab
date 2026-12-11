---
id: m3.knurled-knob
title: A knurled knob
module: m3
level: L2
minutes: 25
skills: [cylinder, chamfer, cut extrude of a small profile, circular pattern with a count parameter, blind hole]
requires: [m3.flanged-bushing]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a thumb knob with a straight knurl: 24 V-grooves round its rim, a chamfered top and a
blind bore for the shaft. The knurl is one small cut patterned round the axis, and the change
test changes how many ridges there are.

## Coming from another CAD tool

There is no knurl feature, here or in most tools: a straight knurl is a circular pattern of one
groove, and a diamond knurl is two opposite-handed helical cuts, patterned (the Stretch). Cut a
single groove with an ordinary extrude, check it, then pattern the *feature*.

## Spec

The drawing is described here (no spec.svg yet).

- **Body:** a cylinder Ø30 mm × 15 mm on z = 0, axis Z; the top edge chamfered 1 mm × 1 mm.
- **Knurl:** 24 straight grooves, the full height, evenly round the rim, the first on +X. Each
  groove is a 90° V whose bottom is 1 mm inside the rim (at r = 14 mm).
- **Bore:** Ø6 mm, 10 mm deep, from the bottom face.
- **Material:** ABS.

| Parameter | Value | Drives |
|---|---|---|
| `knob_d` | 30 mm | the knob's diameter; the grooves sit on its rim |
| `knob_h` | 15 mm | the height, and the grooves' length |
| `groove` | 1 mm | the grooves' depth (and so their width at the rim) |
| `ridges` | 24 (no unit) | the number of grooves |
| `bore_d` | 6 mm | the bore |
| `bore_depth` | 10 mm | the bore's depth |

The check also rebuilds a copy with `ridges` = 30 and one with `knob_h` = 20 mm.

## Hints

### Concept

A triangle on the XY plane with its tip at `knob_d/2 - groove` on the +X axis and its two other
corners outside the rim, at 45° either side, cut through the whole height. Then a circular
pattern of that cut feature about Z, Quantity `ridges`.

### Command

Cylinder, Chamfer, Sketch (a closed three-point line on XY), Extrude (Cut, distance `knob_h`),
Circular Pattern (Object Type: Features, Axis Z, Quantity `ridges`), Hole on the bottom face,
Physical Material.

### Show me

[Watch one groove cut and patterned](script:hint-knurl)

## With the Assistant

```prompt
Model an ABS knob: cylinder Ø30 × 15 mm on z = 0, top edge chamfered 1 mm. Knurl it with 24
straight 90° V-grooves, 1 mm deep, full height, the first on +X, made as one cut and a circular
pattern whose count is the parameter ridges. Ø6 bore 10 mm deep from the bottom. Parameters:
knob_d, knob_h, groove, ridges, bore_d, bore_depth.
```

Agents often pattern the grooves with a fixed count of 24, or cut 24 separate grooves; the
30-ridge change test catches both.

## Stretch

A diamond knurl instead: two Coil cuts with a triangular section, one clockwise and one not, with a
lead of 80 mm over the 15 mm height, patterned `ridges` times together. The stretch set expects
the measured volume. It is slow: about a minute to rebuild on 0.59.0.

## Format notes

- **Measured target.** The grooves' volume is measured (each groove's section inside the rim is
  0.979 mm², but the chamfer takes part of every groove's top); check.yaml gives the hand
  bound. The cylinder, chamfer and bore are exact by hand.
- **`bbox` depends on the ridge count.** With 24 grooves one lies on each axis, so the knob
  measures 29.94 across; with 30 it measures 30.00 in Y. The size check uses tol 0.1.
- **A slow stretch.** The diamond knurl took 55 s in `eval`; the nightly run may want a
  per-fixture timeout key (`timeout_s`), and the web app may be too slow for it. Not graded on
  the web: proposal `stretch: {runs_in: [desktop]}`.
