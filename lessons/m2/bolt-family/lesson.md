---
id: m2.bolt-family
title: A bolt family in one design
module: m2
level: L2
minutes: 35
skills: [configuration table, configuration rows, physical material and mass]
requires: [m2.three-change-tests]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a simplified hex bolt once, then make four sizes of it as rows of a configuration table.
The check grades every row, so each size must rebuild and weigh what it should.

## Coming from another CAD tool

A configuration table is the family table or design table you know: columns are parameters
(and, if you need them, suppressed features, materials and looks), rows are named variants, and
activating a row sets the design to it. Two differences. The table lives in the design, not in
a spreadsheet beside it. And it holds parameter values, not dimensions, so a size you want to
vary must be a user parameter that drives the model first.

## Spec

A hex head and a plain shank (no thread), in steel. The head sits on the XY plane with its top
at Z = k; the shank goes down from Z = 0 to Z = −L, on the Z axis. Two of the head's flats face
±Y.

| Parameter | M6x20 value | Drives |
|---|---|---|
| `d` | 6 mm | the shank diameter |
| `L` | 20 mm | the shank length, under the head |
| `s` | 10 mm | the head's width across flats |
| `k` | 4 mm | the head's height |

The body is `Bolt`, its material Steel (7.85 g/cm³).

The configuration table has the columns `d`, `L`, `s` and `k`, and these rows, in this order,
with M6x20 active:

| Row | `d` | `L` | `s` | `k` | Mass |
|---|---|---|---|---|---|
| M5x16 | 5 mm | 16 mm | 8 mm | 3.5 mm | 3.989 g |
| M6x20 | 6 mm | 20 mm | 10 mm | 4 mm | 7.158 g |
| M6x30 | 6 mm | 30 mm | 10 mm | 4 mm | 9.378 g |
| M8x25 | 8 mm | 25 mm | 13 mm | 5.3 mm | 15.954 g |

The head sizes are those of a standard hex bolt; the thread is left out so the masses have a
closed form.

Drawing: not drawn yet; a side view (head height, shank length, diameter) and a top view of the
hexagon with its across-flats width.

## Hints

### Concept

Build the M6x20 bolt with all four values as parameters, and check it. Then open the
configuration table, add the four parameters as columns (the first row, Default, takes the
current values), rename that row and add the others. Activate a row to see it.

### Command

Circumscribed Polygon (6 sides, diameter `s`) for the head, Circle for the shank, Extrude for
both (the shank downwards, Join). Physical Material for Steel. Configurations is in the MANAGE
tab's CONFIGURATIONS group; Add column there adds parameters.

### Show me

[Watch the table being set up](script:hint-table) ·
[Watch a row being added and activated](script:hint-row)

## With the Assistant

The table is where an agent saves you typing. Build and check the M6x20 bolt yourself, then:

```prompt
Add a configuration table to this design with the parameters d, L, s and k as columns. Rename
the Default row to M6x20 and add M5x16 (5, 16, 8, 3.5 mm), M6x30 (6, 30, 10, 4 mm) and M8x25
(8, 25, 13, 5.3 mm), in the order M5x16, M6x20, M6x30, M8x25. Leave M6x20 active.
```

Run the check. If a row fails on mass, open the table and compare its cells with the spec:
agents sometimes copy a row and forget to change one cell.

## Stretch

Add a feature-suppression column for a 0.5 mm chamfer on the shank's end, on in the M8x25 row
only.

## Format notes

- The `config` kind: `config: {table}` (columns, row names in order, the active row; read with
  `config.table`, read-only) and `config: {row}` (one row as a change test: the checker rebuilds a
  copy with that row's cells and checks `expect`). One check item per row, so progress shows
  which size fails. `config: {rows: all}` (every row in the table, the four above and any the
  learner added) checks only that each rebuilds.
- How the checker gets a row's mass without changing the design: `config.table` gives each row's
  cells; `inspect.parameter_variants` with each row's `param:` cells as `set` rebuilds copies and
  returns `volume_mm3` and `mass_g` per row (at most 12 variants and 16 parameters per call).
  That covers parameter columns only. A row that also switches suppressions or materials needs
  `config.preview`, which checks the rebuild but returns no measurements. Proposal upstream:
  `config.preview {row, measure: true}`, or material and suppression cells in
  `inspect.parameter_variants`.
- New check kind `material: {Bolt: Steel}` (a body's physical material, from the measurement's
  `material`).
