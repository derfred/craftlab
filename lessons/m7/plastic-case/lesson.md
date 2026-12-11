---
id: m7.plastic-case
title: A two-part case with lip, bosses and snap fits
module: m7
level: L3
minutes: 45
skills: [plastic rules, shell, lip and groove, boss, snap fit, interference check]
requires: [m3.bottle]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Design a small two-part ABS case, a base and a lid, that closes with two snap fits, locates on a
lip and groove, and has four screw bosses. Then prove that the parts fit together: no
interference when the case is shut.

## Coming from another CAD tool

The plastic features are the ones you know: lip and groove, boss and snap fit. Two habits differ.
First, a **plastic rule** (wall thickness, draft, rib and boss ratios) is set once and assigned
to bodies. The features read their draft from it, so a boss on a ruled body comes out as a
slightly tapered cone, not a cylinder. Second, the snap fit's hook needs somewhere to go. Here
that is a **window** you cut in the base wall, and the interference check is how you find out
you forgot one.

## Spec

Rule `ABS 2mm`: made from the built-in `ABS (1.5mm)` rule with thickness 2 mm. Make it active and
assign it to both bodies.

- **Base:** a block `L` × `W` × `H` (80 × 50 × 25) standing on XY, centred on the Z axis, body
  `Base`. Shell it open at the top, wall `wall` (2 mm).
- **Lip:** on the base's top rim, inside, 1 mm wide, 2 mm high.
- **Bosses:** four, on the floor at (±30, ±15): Ø7 mm, 10 mm high, with a 2.5 mm hole.
- **Lid:** a block `L` × `W` × `lid_h` (8 mm) sitting on the base, a new body `Lid`. Shell it open
  at the bottom, wall `wall`, then cut a matching groove (1 mm, 2 mm) into its rim.
- **Snap fits:** two, on the lid, at the middle of each long side, 0.6 mm in from the inner wall
  (y = ±22.9). Each points down, with its hook outwards: 12 mm long, 1.5 mm thick, 8 mm wide, and a
  catch 1.5 mm deep and 2 mm long.
- **Windows:** in the base's long walls, where the catches land: 9 × 4 × 3 mm cuts centred at
  (0, ±(W/2 − wall/2), 20).

| Parameter | Value | Drives |
|---|---|---|
| `L` | 80 mm | the length of both parts |
| `W` | 50 mm | the width of both parts and the windows' position |
| `H` | 25 mm | the base's height and where the lid sits |
| `lid_h` | 8 mm | the lid's height |
| `wall` | 2 mm | both shells |

The check makes the case 100 mm long on a copy. The bosses, snap fits and windows sit on the
middle line or are measured from the walls' centre, so they must still land where they should.

Drawing: the shut case in section across the snap fits, showing the catch in its window, the lip
in the groove and a boss. (spec.svg not drawn yet.)

## Hints

### Concept

Work out where the catch ends up. The arm hangs 0.6 mm inside the base's inner wall, and the catch
reaches 1.5 mm outwards, so it pokes 0.9 mm into a 2 mm wall. Without a window, solid meets
solid. The interference check gives you the overlap, and its size tells you which feature is to
blame.

### Command

Plastic tab: **Plastic Rules**, **Assign Rule**, **Lip / Groove**, **Boss** and **Snap Fit**. Use
**Shell** and **Box** (cut, targeting `Base`) from the Solid tab. Then Inspect: **Interference**
with both bodies.

### Show me

[Watch the rule and the bosses](script:hint-bosses) ·
[Watch the snap fit and the interference check](script:hint-snap)

## With the Assistant

```prompt
A two-part ABS case. Parameters L = 80 mm, W = 50 mm, H = 25 mm, lid_h = 8 mm, wall = 2 mm.
Make a plastic rule "ABS 2mm" from "ABS (1.5mm)" with thickness 2 mm, active, and assign it to
both bodies. Base: an L × W × H block on XY centred on Z, body Base, shelled open at the top by
wall; an inside lip on its rim, 1 mm wide, 2 mm high; four bosses on the floor at (±30, ±15),
Ø7, 10 mm high, 2.5 mm hole. Lid: an L × W × lid_h block on top, a new body Lid, shelled open at
the bottom by wall, with a matching groove. Two snap fits on the lid at (0, ±22.9, 31), pointing
down, hooks outwards: 12 mm long, 1.5 thick, 8 wide, catch 1.5 deep, 2 long. Cut 9 × 4 × 3 mm
windows in the base at (0, ±(W/2 − wall/2), 20) for the catches. Then check the two bodies for
interference.
```

Read its interference result yourself. If the windows are missing, the Assistant may tell you the
parts "touch". Check that it reports a count of 0, not just a small overlap.

## Stretch

Add a 1 mm rib from each boss to the nearest long wall, and run **Plastic Rules → Check** to see
whether the ribs meet the rule's rib-to-wall ratio. Not graded.

## Format notes

- `interference: {bodies, count}`: the checker runs `inspect.interference` on the learner's
  design. It is read-only, and the result is the clash count. A provisional key.
- `plastic_rule: {bodies, rule, thickness}`: read from `plastic.rules` (the assigned rule per
  body). A provisional key.
- `feature_count: {kind, count}` counts timeline features of one command type (`plastic.boss`,
  `plastic.snap_fit`). It complements `feature_present`. A provisional key.
- `plastic.snap_fit` and `plastic.boss` positions take numbers only, not expressions (0.59.0).
  So the change test varies only `L`: a change to `W` would leave the snap fits behind. This is a
  real limit of the design, worth a note in the lesson's next revision.
- The volumes are closed form, including the bosses' 2° draft from the rule. See check.yaml.
