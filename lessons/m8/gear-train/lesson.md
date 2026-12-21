---
id: m8.gear-train
title: A two-stage gear train with a checked ratio
module: m8
level: L3
minutes: 40
skills: [inserted gears, gear couplings, compound gears, motion plot, motion interference]
requires: [m8.hinged-lid]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Build a two-stage reduction of 9 : 1 from four standard spur gears, couple them so that turning
the input turns everything else at the right rate, and phase the teeth so nothing collides over
a full turn. The check plots every shaft over one input turn.

## Coming from another CAD tool

A gear coupling here is a motion link between two revolute joints, not a contact between tooth
faces: the ratio comes from the two pitch radii (or the tooth counts) you give it, and the
second joint simply follows. That means a train with the wrong ratio still turns smoothly, so
check the numbers. It also means teeth can pass through each other unless you phase the gears
so they mesh where you join them; a collision check over the motion shows it.

## Spec

Spur gears, module 1, 20° pressure angle, 6 mm face width, 5 mm bore, made with
Insert › Library › Insert Gear:

| Component | Teeth | Shaft centre | Face from z | Joint to the frame |
|---|---|---|---|---|
| `Input gear` | 20 | (0, 0) | 0 | revolute `Input shaft` |
| `Big gear` | 60 | (40, 0) | 0 | revolute `Middle shaft` |
| `Small gear` | 20 | (40, 0) | 6 | rigid to `Big gear` (joint `Compound`) |
| `Output gear` | 60 | (80, 0) | 6 | revolute `Output shaft` |

`Frame` is a grounded plate 135 × 70 × 5 mm below them (x −20…115, y −35…35, z −5…0).
Input gear meshes with Big gear, Small gear with Output gear. A motion study `Input turn` turns
`Input shaft` from 0 to 360 degrees over 36 steps.

The check plays that study on a copy and expects the output to turn 40 degrees, the same way as
the input, and no two gears to collide at any of 13 samples.

## Hints

### Concept

Centre distances are (20 + 60) / 2 = 40 mm. Each mesh turns the follower the other way at
20/60 of the speed, so two meshes give +1/9. A gear coupling needs the joints of both gears;
the compound pair is one rigid unit, so the second coupling starts from `Middle shaft`. To
phase a pair, turn the 60-tooth gear by half a tooth (3°) when you join it, and check with the
collision check rather than by eye.

### Command

Insert › Library › Insert Gear (four times), then Move/Copy each into place. Assemble ›
As-Built Joint on each axle hole (revolute for the shafts, rigid for the compound pair).
Assemble › Gear, twice. Motion Study, then its Check collisions button.

### Show me

[Watch the first coupling](script:hint-gear) ·
[Watch the collision check find the unphased mesh](script:hint-phase)

## With the Assistant

```prompt
Build a two-stage spur gear train: module 1, 6 mm face width, 5 mm bores. Input gear (20
teeth) at (0, 0), Big gear (60) at (40, 0), Small gear (20) on the same shaft as Big gear one
face width higher, Output gear (60) at (80, 0) meshing with Small gear. A grounded frame plate
below them. Revolute joints Input shaft, Middle shaft, Output shaft; Small gear rigid to Big
gear. Gear couplings from the tooth counts. A motion study Input turn, 0 to 360 degrees over
36 steps. Phase the gears so a collision check of the study is clear.
```

Look at `output-ratio` and `no-collisions`. Agents tend to couple Output to Input directly
(one mesh, the wrong ratio and sign), and rarely phase the teeth unless asked.

## Stretch

Add a rack (module 1) under the output gear, on a slider joint, coupled by Rack and Pinion. One
input turn should move it 2π·30/9 = 20.94 mm.

## Format notes

- The tooth phase angles (3° and 2°) are set with the joint's `angle`, which turns the second
  part about the joint axis as it is joined. The Joint dialog's field for it is assumed to be
  `Angle`; this was not checked against the app.
- `plot` (a joint value from `motion.plot` at given samples) and `interference` (`motion.interference`
  over a study, `count: 0` for clear; `budget_s` on the item) are new check kinds.
