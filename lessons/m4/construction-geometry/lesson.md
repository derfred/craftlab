---
id: m4.construction-geometry
title: Construction geometry that follows the part
module: m4
level: L2
minutes: 25
skills: [midplane, sketching on a construction plane, symmetric extrude, the change test with a position check]
requires: [m2.parametric-plate, m3.l-bracket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a clevis block whose slot and cross hole stay centred when the block grows, by sketching
them on a construction plane that sits midway between the block's ends. You learn to make a
reference that follows the part instead of a coordinate.

## Coming from another CAD tool

Construction planes, axes and points are in the **Construct** group. A plane made from faces
(Midplane, Offset Plane from a face, Plane at Angle through an edge) follows those faces when the
part changes. A plane offset from an origin plane by a number does not. Sketches drawn on a
construction plane move with it, and so does everything extruded from them.

## Spec

A block `length` × `width` × `height`, with one corner at the origin (not centred: that is the
point of the exercise). Measured from the block:

- A slot `slot_w` wide and `slot_depth` deep, cut down from the top across the whole width,
  centred along the length.
- A cross hole of diameter `pin_d` along the length, through both arms, centred across the width,
  its axis 8 mm below the top.

The drawing is described here rather than shown: front view along −Y with the slot as a notch in
the top edge, centred, and the hole's circle in each arm; top view with the slot running across.

| Parameter | Value | Drives |
|---|---|---|
| `length` | 60 mm | block length (X); slot and hole stay centred on it |
| `width` | 40 mm | block width (Y); the slot runs right across, the hole stays centred |
| `height` | 30 mm | block height (Z) |
| `slot_w` | 12 mm | slot width |
| `slot_depth` | 20 mm | slot depth from the top |
| `pin_d` | 8 mm | cross-hole diameter |

The check builds your design at `length` = 80 mm and at `width` = 50 mm with `slot_w` = 16 mm,
and checks the volume and that the part's centre of mass stays on the block's centre line.

## Hints

### Concept

A slot "centred along the length" is symmetric about a plane halfway between the end faces. Make
that plane first, from the two end faces, and sketch on it. Extrude both ways by `slot_w` in total
(symmetric), and the slot can't drift.

### Command

**Midplane** (Construct group), picking the faces at x = 0 and x = `length`. **Create Sketch** on
that plane. Extrude with direction **Symmetric**. The cross hole can use the same plane: a circle,
extruded symmetric through more than `length`.

### Show me

[Watch the midplane being made](script:hint-midplane) ·
[Watch the slot sketched on it](script:hint-slot)

## With the Assistant

```prompt
Build a clevis block: length 60, width 40, height 30 mm, one corner at the origin, as named
parameters length, width, height, slot_w (12), slot_depth (20) and pin_d (8). A slot slot_w wide
and slot_depth deep across the full width, centred along the length; a cross hole pin_d along the
length through both arms, centred across the width, 8 mm below the top. Slot and hole must stay
centred when length changes: sketch them on a midplane between the end faces.
```

Check the result, then change `length` to 80 mm. Agents often sketch on the YZ plane with an
offset of 30 mm; the slot then stays at x = 30. The volume doesn't show it, the centre of mass
does.

## Stretch

Add a 4 mm grease hole from the top straight down into the cross hole, centred on it, with its
start on a **construction point** at the centre of the cross hole's circular edge on the end face,
so it follows `height` and `width`.

## Format notes

- **Check kind `center_of_mass`** (provisional, see m4.fix-fragile-design): the only measurable
  sign that the slot stayed put.
- No spec.svg yet: the drawing is described in words. Two views; cheap to draw once the lesson
  style for drawings is settled.
