---
id: m7.sheet-cover
title: Hem, path flange and bead on a cover
module: m7
level: L3
minutes: 35
skills: [hem, path flange, bead, bend table, flat size by hand]
requires: [m7.sheet-chassis]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Make a 1 mm steel cover with a safe front edge (a hem), a stepped back edge from a sketched
profile (a path flange) and a pressed stiffening rib (a bead), and predict its flat size before
the software tells you.

## Coming from another CAD tool

Hems and beads behave as you know them. Two differences. A **Path Flange** takes a chain of
sketch lines drawn on a plane across the edge: each line is one wall as long as the line (to the
outer face from the virtual sharp), each corner a bend, so a Z-shaped return is one feature. And
a **Bead** is a formed feature: it is drawn in the DXF on its own layers (FORM_UP, FORM_DOWN)
and listed in the flat pattern, but the blank itself stays flat.

## Spec

Rule `ST1`: thickness 1 mm, K-factor 0.5, bend radius 1 mm, active.

- **Panel:** `length` × 60 mm (100 × 60) on XY, centred on the origin; base flange, body `Cover`.
- **Front hem:** on the −Y edge, folded under, `hem_l` (6 mm) long to its outer face.
- **Back:** a path flange on the +Y edge from a sketch on the YZ plane: a line from (y, z) =
  (30, 1) up to (30, 21), then back to (15, 21). The return points forward, over the panel.
- **Stiffener:** a bead along the X axis on the top face, 70 mm long, centred, 2 mm deep, 8 mm
  wide, flanks 45° (the default).

| Parameter | Value | Drives |
|---|---|---|
| `length` | 100 mm | the panel's length (X), and so every bend's length |
| `hem_l` | 6 mm | the hem's length |

The check changes `length` to 140 mm and `hem_l` to 8 mm on copies.

Drawing: the cover in end view (hem, panel with the bead's section, back wall and return) and
top view. (spec.svg not drawn yet.)

## Hints

### Concept

Add up the flat across Y before you build: the panel less the back bend's set-back
(R + T = 2 mm), the hem (allowance π·(r + K·T) with the hem's tiny inner radius, plus its leg),
and the back profile (each line less 2 mm per bend at its ends, plus π/2·(R + K·T) per bend).
You should get 98.29 mm.

### Command

Sheet Metal tab: **Sheet Metal Rules**, **Flange** (base), **Hem**, **Path** (pick the
Edge, then the sketch lines as the Path), **Bead** (a sketch line on the panel's top face), then
**Flat Pattern** (its panel lists the bends) or **Bend Table**.

### Show me

[Watch the path flange](script:hint-path) ·
[Watch the bead and the bend table](script:hint-bead)

## With the Assistant

```prompt
Sheet metal cover. Rule ST1: 1 mm, K 0.5, bend radius 1 mm, active. Parameters length = 100 mm,
hem_l = 6 mm. Panel length × 60 mm centred on the origin, body Cover. Hem the −Y edge under,
hem_l long. On the +Y edge, a path flange from a sketch on YZ: a line from (y, z) = (30, 1) to
(30, 21), then to (15, 21). A bead along X on the top face, 70 mm long centred, 2 mm deep, 8 mm
wide. Give me the flat size and the bend table, and show your arithmetic for the flat width.
```

Compare its arithmetic with the hint's. A common slip is to forget that the back bend sets the
panel back by 2 mm, or to fold the hem up instead of under: the bend table's direction says so.

## Stretch

Add a **Jog** across the return so its front edge steps down 3 mm, and work out the new flat
width by hand first. Not graded.

## Format notes

- `flat_pattern` with a list of bends (angle, direction, allowance) and `beads: {count}`; see
  m7.sheet-chassis.
- The volume is measured because the bead's formed flanks stretch the sheet; the flat-pattern
  items carry the hand arithmetic instead. The `wrong/no-bead.json` fixture shows the volume
  without the bead is exactly flat area × thickness (9,829.39 mm³).
- `hem_l = 8 mm` changes the volume by exactly 2 mm × 100 mm × 1 mm, which the change test uses.
