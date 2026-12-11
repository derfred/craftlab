---
id: m6.offset-and-midsurface
title: Midsurface and thicken a moulded tray
module: m6
level: L3
minutes: 30
skills: [midsurface, thicken symmetric, offset surface, working on a part without history]
requires: [m6.walls-and-caps]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

A moulded tray came with 2 mm walls; the new material needs 3 mm. Extract the tray's
midsurface, then thicken it equally to both sides into a new tray whose wall is a parameter. You
learn the sheet-and-thickness view of a thin part, and why thickening the midsurface keeps the
part centred where thickening a face does not.

## Coming from another CAD tool

Midsurface works as you know it: it pairs faces that face each other across material and puts a
surface halfway between them. SolidCraft's version reports what it could not pair in the reply's
warning, and stores the pairs it chose in the feature, so a later edit keeps them. Thicken with
**Symmetric** grows the sheet half the thickness to each side. The start file has no history
(a base feature), as an imported part would.

## Spec

The start file holds `Tray`: a box 100 × 60 × 30 mm (bottom on Z = 0, centred on the origin),
open at the top, with 2 mm walls and a 2 mm floor, as a body without history.

1. Add the parameter `wall` = 3 mm.
2. **Midsurface** of `Tray`: one open surface body, named `Mid` (four walls and the floor,
   1 mm inside the outer faces).
3. **Thicken** `Mid` by `wall`, Symmetric, as a new body; rename it `Tray 3mm`.
4. Keep the original `Tray` (it is the reference for the old part).

| Parameter | Value | Drives |
|---|---|---|
| `wall` | 3 mm | the new tray's wall and floor |

The check changes `wall` to 4 mm on a copy.

Drawing: the tray in section, with the midsurface dashed 1 mm inside the outer faces. (spec.svg
not drawn yet.)

## Hints

### Concept

Every wall of the old tray has a midplane 1 mm in from the outside. Thickening that midplane by
3 mm symmetric puts 1.5 mm on each side, so the new walls grow outwards by 0.5 mm and inwards by
0.5 mm. Thickening without Symmetric puts all 3 mm on one side and the tray shrinks or grows.

### Command

Surface tab: **Midsurface** (pick the body; the defaults pair all five walls), **Thicken** with
Symmetric on and Operation New Body, then Rename in the Browser.

### Show me

[Watch the midsurface being made](script:hint-midsurface) ·
[Watch symmetric and one-sided thicken side by side](script:hint-symmetric)

## With the Assistant

```prompt
The body Tray is a 2 mm-walled tray without history. Add a parameter wall = 3 mm. Make its
midsurface as a body named Mid, then thicken Mid by wall, symmetric, as a new body named
"Tray 3mm". Keep Tray. Tell me the new body's volume and bounding box.
```

Check its numbers against the spec: the new tray is 101 × 61 mm and 30.5 mm tall. A tray that is
still 100 × 60 was thickened to one side only.

## Stretch

**Offset Surface** the old tray's five outside faces 1 mm outwards: a clearance envelope for a
sleeve. Each plane moves exactly and keeps its size, so the envelope's area is the outside's.

## Format notes

- `body_count` again distinguishes solids and surfaces: two solids (`Tray`, `Tray 3mm`) and one
  surface (`Mid`).
- The start file uses `body.remove_history` so the tray has no editable history, like an import;
  that is a start-file technique worth a line in the format doc (an alternative to shipping a
  STEP file, as m6.repair-import does).
- The stretch checks a surface body's area: `area` as a check kind (eval reports `area_mm2` per
  body). Provisional: `area: <mm²>` with `body:`. The Offset Surface body has no name field, so
  the body is selected by what it is: `body: {surface: true, created_by: OffsetSurfaceFeature}`
  (provisional selector).
- `bbox_min: [x, y, z]` (provisional kind): where the box starts, not only its size, to tell a
  symmetric thicken from a one-sided one of the same size class. eval reports `bbox.min`.
