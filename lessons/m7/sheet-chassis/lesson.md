---
id: m7.sheet-chassis
title: A sheet-metal electronics chassis and its flat pattern
module: m7
level: L3
minutes: 50
skills: [sheet metal rules, base and edge flanges, chained bends, perforation, press-in hardware, flat pattern, DXF export]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
hand_in:
  kind: file
  accept: [chassis.dxf]
  runs_learner_code: false
---

## Goal

Model a folded aluminium chassis for a circuit board: a base with two walls and inward lips, a
vent field and four press-in nuts. Then hand in its flat-pattern DXF, the file a laser cutter
and press brake work from. You learn that the shop's rule (thickness, K-factor, radius) decides
the flat, and that the folded part looks the same whatever K-factor you typed.

## Coming from another CAD tool

The workflow is the one you know: a rule, a base flange from a sketch, edge flanges, then the
flat pattern. Three things to know here. The rule lives in **Sheet Metal Rules**, and a flange
takes no thickness or radius of its own. A flange's **Then** list bends the far edge again in
the same feature, so a wall with a lip is one flange. And the flat pattern is not a separate
document: **Create Flat Pattern** shows it, **Export Flat Pattern as DXF** writes it, with the
bend lines on their own layers.

## Spec

Rule `AL1.5`: thickness 1.5 mm, K-factor 0.4, bend radius 1.5 mm (the shop's numbers). Make it
the active rule.

- **Base:** a rectangle `width` × `depth` (120 × 80) on XY, centred on the origin; base flange,
  body `Chassis`.
- **Walls:** both `width`-long edges flanged up 90°, `wall_h` (40 mm) high measured to the
  outside, each with a lip bent 90° inwards at its top, `lip` (10 mm) high. One feature.
- **Vent:** a staggered perforation, holes Ø 4 at 7 mm pitch, cut into the model, inside a
  60 × 40 mm rectangle centred on the base.
- **Nuts:** four M3 press-in nuts on the base, at ±(`width`/2 − `inset`), ±(`depth`/2 − `inset`).
- **Hand in:** the flat pattern as `chassis.dxf` (Export Flat Pattern as DXF, layers by role,
  bend lines on).

| Parameter | Value | Drives |
|---|---|---|
| `width` | 120 mm | the base's length and the walls' length |
| `depth` | 80 mm | the base's width (between the walls) |
| `wall_h` | 40 mm | the walls' height, outside |
| `lip` | 10 mm | the lips' height |
| `inset` | 15 mm | the nuts' distance from the base's edges |

The check changes `width` to 150 mm and `wall_h` to 50 mm on copies.

Drawing: the folded part in end view (wall, lip, base) and top view (vent field, nuts); the flat
pattern with its four bend lines. (spec.svg not drawn yet.)

## Hints

### Concept

Work the flat out before you model it. Each 90° bend sets back (R + T) = 3 mm from the sharp
corner and adds a bend allowance of π/2 · (R + K·T) = 3.299 mm. Across the base: 80 − 2 · 3 = 74;
each wall leg 40 − 3 − 3 = 34; each lip leg 10 − 3 = 7. The flat is 120 by
74 + 2 · (3.299 + 34 + 3.299 + 7) = 169.19 mm. If your flat says 170.14, the K-factor is 0.5.

### Command

Sheet Metal tab: **Sheet Metal Rules**, **Flange** (base from the sketch; then Edge, with a
Then row for the lip), **Perforate**, **Press-in Hardware**, **Create Flat Pattern**, then
**Export Flat Pattern as DXF** from the flat pattern's menu.

### Show me

[Watch the rule and the walls](script:hint-walls) ·
[Watch the flat pattern and the DXF export](script:hint-flat)

## With the Assistant

```prompt
Build a sheet-metal chassis. Rule AL1.5: 1.5 mm thick, K-factor 0.4, bend radius 1.5 mm, active.
Parameters width = 120 mm, depth = 80 mm, wall_h = 40 mm, lip = 10 mm, inset = 15 mm. Base:
width × depth centred on the origin, body Chassis. Flange both width-long edges up 90°, wall_h
high to the outside, each with a 90° lip inwards, lip high, in one feature. Vent: staggered
perforation Ø 4 mm at 7 mm pitch inside a 60 × 40 mm rectangle centred on the base, cut into the
model. Four M3 press-in nuts at ±(width/2 − inset), ±(depth/2 − inset). Then report the flat
pattern's size and the bend table.
```

Check the flat size it reports against 120 × 169.19. An agent that invents a K-factor ("0.5 is
typical") gets 170.14: the folded part is identical, so only the flat pattern catches it. Then
export the DXF yourself and hand it in.

## Stretch

Hem the lips' free edges (6 mm) so the edge a hand touches is folded over, and check the new
flat size by hand before you look.

## Format notes

- `flat_pattern: {body, size, bends, perforations, hardware}`: answered by
  `sheet.flat_pattern {body, summary: true}`, read-only. `bends` can be a count or a list of
  `{angle, direction, allowance, length}`.
- `artifact: {as: dxf}` for the hand-in. What is checked inside a DXF needs keys:
  provisional `dxf: {layers: {OUTLINE: {extent: [w, h]}, BEND_UP: {lines: 4}, PERFORATION:
  {circles: 35}, CUT: {circles: 4}}}`. The checker can also make the same DXF itself, headless
  and read-only, with `sheet.export_dxf` without a path (it returns the DXF text), and compare
  the two: provisional `same_as: {command: sheet.export_dxf, params: {body: Chassis}}`.
- The volume cannot catch a wrong K-factor (the folded solid does not depend on it), which is
  why `flat` is a separate item; the fixture `wrong/wrong-k-factor.json` proves it.
- The perforation count (35) is measured, with a sanity bound; the engine's margin and staggered
  layout decide it.
