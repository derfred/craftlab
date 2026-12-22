---
id: m8.cam-follower
title: An eccentric cam and its follower
module: m8
level: L4
minutes: 40
skills: [cam coupling, slider joint, motion plot, parameters that drive a mechanism]
requires: [m8.four-bar-linkage]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Make a disc cam, mounted off centre on its shaft, lift a knife-edge follower, and plot the lift
over one turn. The eccentricity is a parameter: when it changes, the cam moves on its shaft and
the follower's lift follows. That is this module's change test.

## Coming from another CAD tool

A cam here is a motion link: you give the cam's joint, the follower's joint and the cam's
outline, and SolidCraft works out the follower's travel for every cam angle. There is no contact
solving during motion. The table is worked out again after every edit, so a cam that grows or
moves by a parameter keeps driving its follower correctly. The follower keeps where it is when
the coupling is made, so model it touching the cam.

## Spec

| Part (component) | Shape | Joint |
|---|---|---|
| `Frame` (grounded) | plate 80 × 10 × 100 mm, x −40…40, y −15…−5, z −40…60 | |
| `Cam` | disc, radius `cam_r` = 20 mm, 8 mm thick (y 0…8), its centre at (0, ·, `ecc`) | revolute `Camshaft` about the Y axis through (0, −5, 0) |
| `Follower` | rod Ø6 × 40 mm, standing on the cam at (0, 4, 25), along +Z | slider `Follower slide` along Z, limits −20 to 20 mm |

| Parameter | Value | Drives |
|---|---|---|
| `ecc` | 5 mm | the disc centre's height above the shaft axis |
| `cam_r` | 20 mm | the disc radius |

Couple them with a knife-edge cam coupling (Camshaft drives Follower slide, the disc's outline
as the profile). A motion study `Cam turn` turns `Camshaft` from 0 to 360 degrees over 36 steps.

The check plots the follower over the study, then sets `ecc` to 8 mm on a copy and plots it
again: the lift must grow from 10 mm to 16 mm.

## Hints

### Concept

A knife edge on a circle of radius r whose centre sits e off the shaft rises and falls by 2e per
turn. Put `ecc` into the disc's position (not a number), so the cam moves when it changes. The
follower's slider axis must pass over the cam.

### Command

Create › Cylinder twice (disc and rod), a Box for the plate. Components and Ground as before.
Assemble › As-Built Joint (Revolute, Slider), since the parts already sit where they belong.
Assemble › Cam: the cam's joint, the follower's joint and an edge of the disc. Motion Study, and
its Plot row.

### Show me

[Watch the cam coupling being made](script:hint-cam) ·
[Watch the plot change with ecc](script:hint-plot)

## With the Assistant

```prompt
Build an eccentric cam mechanism. Parameters ecc = 5 mm and cam_r = 20 mm. A grounded Frame
plate 80 × 10 × 100 mm at x −40..40, y −15..−5, z −40..60. A Cam component: a disc of radius
cam_r, 8 mm thick from y = 0 to 8, centred at (0, y, ecc), on a revolute joint Camshaft about Y
through (0, −5, 0). A Follower component: a 6 mm rod 40 mm long standing at (0, 4, 25) along +Z
on a slider Follower slide along Z, limits −20 to 20 mm. Couple them with a knife-edge cam
using the disc's outline, and add a motion study Cam turn, Camshaft 0 to 360 degrees over 36
steps. Use the parameters for the disc's position and size.
```

If `lift-change` fails, the agent typed 5 for the disc height instead of `ecc`.

## Stretch

Make the follower a roller of radius 4 mm and compare the plot with the knife edge: the rise
is the same, the curve is not.

## Format notes

- The change test here grades a mechanism: the plot's `range` (its expect field) is the plotted
  value's max − min, because the follower keeps its offset when the cam moves (at `ecc` = 8 the
  values run +3 … −13, not 0 … −16). Inside the change test's `expect`, the plot carries its own
  `expect: {range: …}`.
- The change test must run on the saved design (`run --in design.sc --param ecc=8mm`), as the
  checker does. Replaying reference.json with `--param` re-picks the cam edge at its scripted
  point, which only works while the point still lies on the disc.
