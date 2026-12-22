---
id: m7.welded-frame
title: A welded tube frame with a cross member
module: m7
level: L3
minutes: 35
skills: [frame sketch, frame member, mitre corners, physical material, fillet weld, weld status]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Build a steel frame from 40 × 40 × 3 mm square tube: a mitred rectangle with one cross member.
Weld the cross member in on both sides at each end, then check its mass and that every weld is
still there after the frame is made longer.

## Coming from another CAD tool

Frame members are drawn the way you would expect: you sketch lines, pick a profile, and each line
becomes a tube, trimmed to its neighbours at the corners. A **Weld** here is a record with a
bead drawn in bronze (not a body: it doesn't count in mass or export), and every weld is tied to
the faces it was picked on. **Weld Status** looks for
those faces again after each change and reports `built`, `no_longer_fits` or `lost`. A weld whose
faces have moved away from where you picked them is lost. That matters when you decide what the
frame's parameters move (see the Spec).

## Spec

A sketch `Frame` on XY:

- a rectangle from the origin, `L` × `W` (600 × 400), dimensioned with the parameters;
- a cross member line from the bottom side to the top side, vertical, `bay` (300 mm) from the
  left side.

| Parameter | Value | Drives |
|---|---|---|
| `L` | 600 mm | the frame's length (centre lines) |
| `W` | 400 mm | the frame's width (centre lines) |
| `bay` | 300 mm | the cross member's distance from the left side |

The members are 40 × 40 × 3 mm rectangular tube with sharp corners, centred on the lines, with
mitred corners. Their material is steel.

The welds are four fillet welds, throat `a` 3 mm. At each end, weld the cross member's left side
and its right side to the rail it meets.

The check makes the frame 800 mm long on a copy. The cross member stays 300 mm from the left
side, so all four welds must still be built.

Drawing: the frame in top view with the weld symbols at the cross member. (spec.svg not drawn
yet.)

## Hints

### Concept

Work out the steel before you build. The tube's section is 40² − 34² = 444 mm². The centre lines
are 2 × 600 + 2 × 400 long, plus the cross member between the rails' inner faces, 400 − 40 =
360. Mitred corners add as much at the outside as they take away at the inside. So the steel is
444 × 2360 = 1,047,840 mm³, which is 8.23 kg at 7.85 g/cm³.

### Command

**Sketch**: Rectangle (two point) and Line, with **Coincident**, **Vertical** and a **Dimension**
from the origin. Weldments tab: **Frame Member** (pick a line and tick All Lines, profile
Rectangular Tube, Corner Type Mitre). Solid tab: **Physical Material**. Weldments tab: **Weld** (Fillet; pick the cross
member's side face, then the rail's inner face), and finally **Weld Status**.

### Show me

[Watch the members](script:hint-members) ·
[Watch one weld](script:hint-weld)

## With the Assistant

```prompt
A steel frame from 40 x 40 x 3 mm square tube, sharp corners. Parameters L = 600 mm, W = 400 mm,
bay = 300 mm. Sketch Frame on XY: a rectangle from the origin, L by W, and a vertical line from
the bottom side to the top side, bay from the left side. Frame members on every line, centred,
mitred corners. Material steel. Fillet-weld the cross member to both rails with a = 3 mm, on
both sides of the cross member: four welds. Report the frame's mass and each weld's status.
```

Check its mass against your own figure from the hint. Then make the frame longer, to L = 800, and
ask for the weld status again. If a weld is lost, look at how the cross member is placed: was it
dimensioned from the left side, or put at the middle?

## Stretch

Add a **Gusset** to each outer corner, 3 mm thick. Then find out whether the frame's mass goes up
by the amount you expect. Not graded.

## Format notes

- `welds: {count, status}` is answered by `weld.status`, which is read-only and
  headless. `weld.status` gives no size, so the bead's volume carries the throat size.
- `mass: {value, body}` (grams) and `material: Steel` with an item-level `body:` are read from the
  evaluation's per-body `mass_g` and `material`.
- The draft's `members` item had three kinds; it is now `member-count`, `no-surfaces` and
  `members-clear`.
- `body: {created_by: frame.member}` selects the members whatever their names. The members are
  called `Rect Tube 40x40x3`, `… (2)` and so on, in the order of the sketch's lines.
- Limit (0.59.0): a weld's picks are stored as body, face index and point. When a change moves the
  picked face, the weld becomes `lost` with "face 7 of part `Rect Tube 40x40x3 (5)` is not where
  it was picked". Picking a face by its name ("F2:l5:face:1") is refused with "must be a point
  [x, y, z] of numbers". So the cross member is placed by `bay` from the left, not at L/2, and
  the change test moves only `L`. A change to `W` would lose W3 and W4.
