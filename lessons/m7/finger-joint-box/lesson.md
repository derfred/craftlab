---
id: m7.finger-joint-box
title: A finger-jointed box ready for laser cutting
module: m7
level: L3
minutes: 35
skills: [plates as bodies, finger joint, interference check, sheet convert, DXF per part]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
hand_in:
  kind: folder
  accept: [box-bottom.dxf, box-front.dxf, box-back.dxf, box-left.dxf, box-right.dxf]
  runs_learner_code: false
---

## Goal

Design an open box from five 3 mm plywood plates that slot together with finger joints. The box
should be driven by four parameters. Then hand in one DXF per plate, ready to send to a laser
cutter.

## Coming from another CAD tool

The plates are modelled where they sit in the finished box, as separate bodies that overlap at
the corners. **Finger Joint** then cuts tabs and slots into each pair of overlapping plates. The
first plate you select is joined to each of the others in turn, so the order matters. For the
cutter, each plate is turned into a flat sheet part with **Convert to Sheet Metal**. It has no
bends, so its flat pattern is the plate itself. **Export DXF** then writes one outline per
plate.

## Spec

Plates `t` thick (3 mm), all as new bodies:

- `Bottom`: `L` × `W` (100 × 80) on XY, centred on the Z axis, from z = 0 to t.
- `Front` and `Back`: `L` long, `H` (50) high, standing on XY with their outer faces at y = ∓W/2.
- `Left` and `Right`: `W` long, `H` high, with their outer faces at x = ∓L/2.

Joints:

- the bottom to each of the four walls, 3 fingers (7 segments per edge);
- `Left` to `Front` and `Back`, and `Right` to `Front` and `Back`, 2 fingers (5 segments).

| Parameter | Value | Drives |
|---|---|---|
| `L` | 100 mm | the box's outside length |
| `W` | 80 mm | the box's outside width |
| `H` | 50 mm | the box's outside height |
| `t` | 3 mm | the plywood's thickness: every plate and every finger's depth |

Make a sheet rule `Ply3` with thickness `t` and convert every plate with it. Hand in five DXF
files, one per plate: `box-bottom.dxf`, `box-front.dxf`, `box-back.dxf`, `box-left.dxf`,
`box-right.dxf`.

The check makes the box 60 mm high on one copy, and changes the plywood to 4 mm on another.

Drawing: the box in iso view, exploded, and the five flat outlines. (spec.svg not drawn yet.)

## Hints

### Concept

Before you add the joints, the plates overlap at every corner. Interference shows eight
overlaps, and that is what you want: Finger Joint shares out each overlap between the two
plates. Once the joints are made, check again. There should be no overlaps left, and the box's
volume should be the outer block less the hollow inside it: 100·80·50 − 94·74·47 = 73,068 mm³.

### Command

Solid tab: **Box** (five new bodies), then **Finger Joint** three times. Inspect:
**Interference** with all five plates. Sheet Metal tab: **Sheet Metal Rules**, **Convert to
Sheet Metal** (pick each plate's big face), and **Export DXF** with **One file per body**.

### Show me

[Watch the joints](script:hint-joints) ·
[Watch the DXF export](script:hint-dxf)

## With the Assistant

```prompt
A laser-cut box from 3 mm plywood. Parameters L = 100 mm, W = 80 mm, H = 50 mm, t = 3 mm.
Five plates as separate bodies: Bottom (L × W × t on XY, centred), Front and Back (L × t × H, outer
faces at y = ∓W/2), Left and Right (t × W × H, outer faces at x = ∓L/2). Finger-joint the
bottom to all four walls with 3 fingers, then Left to Front and Back, and Right to Front and
Back, with 2. Check that no plates interfere. Make a sheet rule Ply3 with thickness t, convert
each plate, and export one DXF per plate.
```

Then open the Bottom's DXF and count its outline lines yourself. Each edge has 7 segments and
6 jogs between them, so there should be 52 lines. If the Assistant reports success but there
are 4 lines, the joint wasn't made.

## Stretch

Laser kerf makes slots a little wider than drawn. Add a parameter `fit` = 0.1 mm and use it as
every Finger Joint's clearance. Then work out how much smaller the total volume gets. Next, add
a `Divider` plate across the middle, standing on the bottom, and join it to the bottom with **Tab
and Slot** (2 tabs). Put it in the timeline before the finger joints. Not graded.

## Format notes

- `interference: {bodies, count}` as in m7.plastic-case.
- `dxf: {body, layers}` is a provisional key. The checker runs `sheet.export_dxf {body}` without
  a path, which is read-only and headless and returns the DXF text, and it counts the entities
  and measures the extent per layer. `artifact` with `same_as` checks the learner's hand-in
  against the same export (see m7.sheet-chassis).
- `artifact: {as: dxf, files}` takes a list of files here, one per plate. The format doc shows one
  file per artifact; `hand_in` in the front matter is a folder.
- `flat_pattern` on a converted plate gives `flat_size_mm: [w, h, thickness]`. The third number
  is used to check the thickness after the `t` change.
- Limit (0.59.0): Tab and Slot on a bottom that is already finger-jointed fails with "tab and
  slot: plate_contact: plane section: a section that does not close". It works when it comes
  first in the timeline. That is why the stretch says so.
- `body_names` lists the bodies that must exist, by name: its own item (`body-names`), stronger
  than `body_count`.
