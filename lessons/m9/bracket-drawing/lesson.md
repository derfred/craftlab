---
id: m9.bracket-drawing
title: A complete drawing of the L-bracket
module: m9
level: L2
minutes: 45
skills: [drawing views, model dimensions, sheet dimensions, title block, Check Drawing, PDF export]
requires: [m3.l-bracket]
spec_from: m3.l-bracket
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
hand_in:
  kind: file
  accept: ["*.pdf"]
  runs_learner_code: false
---

## Goal

Make a one-sheet manufacturing drawing of the L-bracket: three orthographic views and an
isometric, every size a machinist needs, a filled-in title block, and a PDF. You learn to pull
dimensions from the model, add the missing ones on the sheet, and use Check Drawing until it has
nothing left to say.

## Coming from another CAD tool

The drawing is inside the design and follows it. Views come from the model; Model Dimensions
brings in the sketch and feature dimensions that read cleanly in a view, and you add the rest.
Check Drawing lists problems by kind and reports **coverage**: which features no dimension or
note points at yet. Coverage tells you a feature is dimensioned at all, not that it is fully
dimensioned, so the spec below lists the sizes that must appear.

## Spec

Open the start file: the M3 bracket (bent plate with a gusset, four holes, chamfered corners),
in aluminium. Make a drawing named `Bracket drawing` on the
built-in ISO A3 part template, third-angle projection (the template's default).

Views: front, top and right (projected from the front) and an isometric.

Dimensions that must appear, each once or more, read from the model (not typed over):

| Size | Value | Where it is |
|---|---|---|
| width | 60 | overall, along X |
| base | 50 | overall, along Y |
| height | 40 | overall, along Z |
| thickness | 5 | the plate, and the gusset in the top view |
| bend | R5 and R10 | inside and outside of the bend |
| holes | Ø6.6 | all four (one callout per pair is enough) |
| hole spacing | 36 | between the two base holes and between the two upright holes |
| hole positions | 12 | base holes from the free end; upright holes from the top |
| chamfers | 8 × 8 | the two free corners of the base |
| gusset | 30 and 30 | its top and its toe, from the outside faces (thickness + rib) |

Title block: part number `CL-M3-001`, finish `Clear anodised`, organisation (owner) filled in.
Title, material and mass come from the design.

Hand in the PDF of the sheet, exported with its provenance stamp (on by default for PDF).

The check runs Check Drawing (no findings, every feature covered), reads the dimension values
and title block, and verifies the PDF against your saved design.

## Hints

### Concept

Let the template place the standard views, then bring in the model's dimensions view by view.
What is left (hole spacing and positions, the chamfers, the gusset, overall sizes) you add on
the sheet. Check Drawing's coverage names the features still without a dimension: with model
dimensions only, Gusset, Mirror holes and Corners are not covered. Run Check Drawing after every few steps; an empty title block field is a
finding too.

### Command

File › New Drawing, then Layout › Base View and Place standard views. In the drawing: select a
view in the Browser and Annotate › Model Dims., Annotate › Dimension for the rest, Review › Check
Drawing, Review › Export (PDF). The part number, organisation and finish for the title block are
design properties (File › Design Properties).

### Show me

[Watch the model dimensions come in](script:hint-model-dims) ·
[Watch Check Drawing find the empty fields](script:hint-check)

## With the Assistant

```prompt
Make a drawing of this bracket named Bracket drawing on the ISO A3 part template with the
standard views. Bring in the model dimensions on the front, top and right views, then add what
is missing so these appear: 60, 50, 40, 5 (plate and gusset), R5, R10, Ø6.6, the 36 mm hole
spacing in the base and in the upright, 12 from the base's free end to its holes and from the
top to the upright holes, the 8 × 8 chamfers, and the gusset's top and toe (30) from the outside
faces. Set the drawing's
part number to CL-M3-001, its organisation to my name, and the design's finish to Clear
anodised. Run drawing.check and fix everything it reports.
```

Compare the agent's dimensions with the table: agents tend to dimension hole positions from the
centre line instead of from an edge, which passes coverage but misses `dims-present`.

## Stretch

Add a section view through the gusset and a `2× Ø6.6 THRU` callout for each hole pair.

## Format notes

- reference.json uses a placeholder `{"$view": "<label>"}` where a command needs a view's id:
  view ids are random per run (`drawing.view.*` gives each view a new id), and command scripts
  have no way to use an earlier step's result. The nightly runner must run the script in stages
  (up to the first placeholder, save, `drawing.open` + `drawing.inspect` to map labels to ids,
  continue with `--in`). A `"$ref": {step, path}` form in SolidCraft's own script format would
  remove the staging; proposed upstream.
- New check kinds: `drawing_check` (`solidcraft-cli check` / `drawing.check`: findings and
  coverage), `drawing_views`, `drawing_dimensions` (values read with `drawing.status` then
  `drawing.dimension.inspect` per id), `title_block` (`drawing.inspect`'s `title_block_cells`),
  and `artifact` of kind `pdf` (`file.verify_export` against the saved design).
- `runs_in: [web, desktop]`: drawings work in the web app (SolidCraft's web API test makes and
  exports one). `file.verify_export` reads local files, so the PDF check runs in the checker,
  not in the page.
- No spec.svg: the drawing is the deliverable, and a picture of it would be the answer. The part
  is the M3 bracket; `start.json` is `file.new` + a copy of `m3/l-bracket/reference.json`, and
  `spec_from: m3.l-bracket` (provisional) marks the dependency. This drawing could become M3's
  missing spec image.
- The gusset's legs (rib = 25, from the inside corner) can't be dimensioned directly: the inside
  corner is filleted, so there is no vertex there. The reference dimensions the gusset's top and
  toe from the outside faces (30 = thickness + rib); a virtual-sharp `intersection` corner would
  give 25 but was not tried.
