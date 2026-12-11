---
id: m1.slotted-plate
title: A slotted adjustment plate
module: m1
level: L1
minutes: 25
skills: [slots, sketch mirror, symmetry about an axis, named dimensions]
requires: [m1.gasket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a plate with two adjustment slots that stay centred and symmetric when their length or
spacing changes. It teaches slots, mirroring sketch geometry, and where to put a slot's
dimensions so it grows the way the design means.

## Coming from another CAD tool

A slot here is one sketch object made of two lines and two arcs that keep their shape: give it a
length and a width and three freedoms are left, its position and direction. Overall Slot measures
the length end to end; Center-to-Center Slot measures between the arc centres. Mirror (SKETCH tab)
copies curves across a line and ties each copy to its original with symmetry, so the copy needs
no dimensions of its own.

## Spec

A 6 mm plate, 100 × 60 mm, centred on the origin in the XY plane, with two slots running along Y:

- Each slot is 30 mm long overall and 8.5 mm wide (clearance for M8).
- The slots are 60 mm apart, centre to centre, symmetric about the plate's centre.
- Each slot is centred on the plate's long centre line, so it grows equally both ways.

(Drawing: top view, the plate with two vertical slots, 60 between slot centres, slot 30 overall,
8.5 wide; side view 6 thick.)

| Named dimension | Value | Drives |
|---|---|---|
| `slot_len` | 30 mm | both slots' overall length |
| `slot_w` | 8.5 mm | both slots' width |
| `slot_pitch` | 60 mm | the distance between the slots |

The check changes `slot_len` to 40 mm and `slot_pitch` to 70 mm on a copy of your design and
compares it, body against body, with the reference at the same values.

## Hints

### Concept

Draw one slot and make it right, then mirror it about the vertical axis. A slot stays centred
when its two arc centres are symmetric about the horizontal axis; a dimension from the origin to
one end would make it grow one way only.

### Command

Overall Slot (SKETCH › CREATE, under Slot), Symmetry (the two arc centres, the horizontal axis),
Mirror (the slot, the vertical axis), then one Dimension between the two slots' arc centres.

### Show me

[Watch the slot being centred and mirrored](script:hint-mirror)

## With the Assistant

```prompt
Make a 6 mm plate, 100 × 60 mm, centred on the origin on XY, with two 8.5 mm wide slots running
along Y, 30 mm long overall and 60 mm apart. Name the dimensions slot_len, slot_w and slot_pitch.
Keep the slots centred on the plate's long centre line and symmetric about its centre, so they
grow both ways when slot_len changes. Leave the sketch fully constrained.
```

Run the check. An agent often dimensions a slot's end from the origin: the volume is then right
and `longer-slot` fails because the slots grow upwards only.

## Stretch

Add a third slot on the centre line, running along X, 20 mm long, and keep everything symmetric.

## Format notes

- `compare: {with: reference}` inside a change test is what catches the slot that grows one way: the
  volume, the bounding box and the face count are all the same as the reference's
  (wrong/slot-grows-one-way.json). Verified with `inspect.compare`: "identical within 0.01 mm"
  for the reference, "4 regions differ by more than 0.01 mm" for the wrong fixture at
  slot_len = 40.
- No spec.svg yet.
