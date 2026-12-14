---
id: m9
title: Output
level: L2–L3
lessons:
  - bracket-drawing
  - gdt-datums
  - product-render
  - print-3mf
  - step-and-dxf
---

A design is finished when someone else can use it: a machinist reads a drawing, a supplier
imports a STEP file, a printer slices a 3MF, a customer looks at a picture. This module takes the
L-bracket from M3 out of SolidCraft in each of those forms.

Topics: drawings (views, dimensions, title block, GD&T, model-based definition), rendering,
STEP, 3MF and STL export, Send to Slicer, DXF.

Most checks here read files you hand in (a PDF, a 3MF, a STEP and a DXF) as well as the design.
The drawing checks use SolidCraft's own **Check Drawing**, which you can run yourself.

## Coming from another CAD tool

- **Drawings live in the design.** A drawing is part of the `.sc` file (or a `.scdwg` beside it)
  and follows the model; there is no separate drawing document to keep in step. Views are made
  from the model, dimensions either pulled from the model's own sketch and feature dimensions
  or added on the sheet.
- **Check Drawing is a linter.** It lists what is wrong or missing (lost references, overridden
  values, empty title block fields, views off the sheet) and which features no dimension points
  at. It is the closest thing to a checker's eye you have while you work.
- **Exports can carry a stamp.** A PDF or STEP export can say which exact design it was made from,
  and **Verify Export** checks a file against the design later.
- **Print orientation belongs to the body.** You mark the face a part should print on once; every
  3MF, STL or slicer send lays it down on that face.

## MVP

`bracket-drawing` and `print-3mf`. `gdt-datums` needs the first.

## Starting point

Every lesson starts from the same `start.json`: the M3 L-bracket, `m3.l-bracket` (parameters
`width` 60, `base` 50, `height` 40, `thickness` 5, `bend_r` 5, `hole_d` 6.6, `inset` 12, `rib`
25 mm; a bent plate with a gusset, four Ø6.6 holes and two chamfered corners; 25,065.73 mm³),
in aluminium, in a design named `L-bracket`. Each `start.json` is `file.new` followed by a copy of
`m3/l-bracket/reference.json`, and each lesson says `spec_from: m3.l-bracket` (provisional); if
that reference changes, the copies and the drawing, 3MF, STEP and DXF targets here change too.
