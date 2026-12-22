---
id: m8.vise-contact
title: A bench vise that stops on the workpiece
module: m8
level: L4
minutes: 45
skills: [slider joint, screw coupling, rigid joint, contact sets, joint sweep]
requires: [m8.gear-train]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a simple vise whose handle turns a screw that moves the jaw, and make the jaw stop where
it meets the workpiece instead of passing through it. The check turns the handle on a copy and
expects the jaw to stop after exactly ten turns.

## Coming from another CAD tool

Joints don't know about solid material: a drive moves parts through each other unless you ask
for contact. A **contact set** names the parts that must not pass through each other; with sets
enabled, a drive, a drag and a sweep stop where two parts of one set touch. Keep sets small (the
parts that really meet): every pair costs time.

The screw here is a coupling between two joints, a revolute for the turn and a slider for the
travel, with the pitch as its ratio.

## Spec

All boxes are axis-aligned; sizes x × y × z in mm.

| Component | Bodies | Notes |
|---|---|---|
| `Body` (grounded) | base 120 × 40 × 10 at (0, −20, 0); fixed jaw 10 × 40 × 30 at (0, −20, 10); end block 10 × 40 × 30 at (110, −20, 10), with a Ø12 hole along X at y = 0, z = 25 | one body |
| `Moving jaw` | 10 × 40 × 30 at (70, −20, 10) | 60 mm from the fixed jaw |
| `Screw` | shaft Ø10 × 70 from (80, 0, 25) along +X; handle bar Ø6 × 60 along Y, centred at (145, 0, 25) | |
| `Workpiece` | 40 × 30 × 20 at (10, −15, 10) | against the fixed jaw |

| Joint | Type | Between | Notes |
|---|---|---|---|
| `Jaw slide` | slider | Body, Moving jaw | along −X (closing is positive), limits 0 to 60 mm |
| `Screw turn` | revolute | Moving jaw, Screw | axis along X through (80, 0, 25) |
| `Workpiece seat` | rigid | Body, Workpiece | where it sits |

A screw coupling with a 2 mm pitch makes `Screw turn` drive `Jaw slide`, one turn closing the
jaw 2 mm. One contact set holds the moving jaw and the workpiece, and contact sets are enabled.

## Hints

### Concept

The screw travels with the jaw, so the screw's revolute joint is on the jaw, not on the body.
The workpiece needs a joint too (rigid, as built), or it floats. The jaw closes 20 mm before it
meets the workpiece: 20 / 2 = 10 turns.

### Command

Assemble › As-Built Joint (Slider, Revolute, since the parts already sit in place; Rigid for the
workpiece), Assemble › Screw (revolute + slider, pitch). Assemble › Contact Set, then Enable
Contact Sets. Sweep Joint to see where the handle stops.

### Show me

[Watch the screw coupling](script:hint-screw) ·
[Watch the contact set stop the jaw](script:hint-contact)

## With the Assistant

```prompt
Make the bench vise in this lesson's spec: components Body (grounded), Moving jaw, Screw and
Workpiece; a slider Jaw slide (Body to Moving jaw, along −X, limits 0 to 60 mm); a revolute
Screw turn (Moving jaw to Screw, along X through (80, 0, 25)); a rigid as-built joint for the
workpiece; a 2 mm pitch screw coupling from Screw turn to Jaw slide; and a contact set of the
moving jaw and the workpiece, enabled. Then sweep Screw turn from 0 to 5000 degrees with the
contact sets and tell me where it stops.
```

The agent's answer should be about 3600 degrees. If it reports 5000, or the jaw's limit, the
contact set is missing or not enabled.

## Stretch

Add a second contact set for the screw and the end block hole, and find out with Find Joint
Limits whether the screw ever touches it.

## Format notes

- `sweep` grades `joint.sweep`, which runs on a copy (read-only). The sweep's default sample
  spacing ran into its sample budget (4096) before 4800° on the wrong-pitch fixture, so the
  check passes `step: 5` (degrees).
- Joint dialog field names for the screw coupling (`Revolute`, `Slider`, `Pitch`) are assumed.
