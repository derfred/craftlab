---
id: m9.step-and-dxf
title: STEP for the supplier, DXF for the laser
module: m9
level: L2
minutes: 20
skills: [STEP export, export stamp, Verify Export, DXF export of a sketch]
requires: [m3.l-bracket]
spec_from: m3.l-bracket
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
hand_in:
  kind: folder
  accept: ["*.step", "*.dxf"]
  runs_learner_code: false
---

## Goal

Hand the bracket to two kinds of supplier: a machine shop that wants the solid as STEP, and a
laser cutter that wants the L profile as a flat DXF in millimetres. The STEP carries a stamp, so
anyone can check later that it came from exactly this version of the design.

## Coming from another CAD tool

STEP is exported as AP242, the exact solid (not a mesh), in millimetres. With **stamp** on, the
file's header carries the design's hash, and **Verify Export** tells you whether a STEP (or a
drawing PDF) still matches the saved design: `match`, `changed`, or `not_stamped`. Material and
appearance are not part of the STEP solid; the receiver sees geometry and the body's name.
A DXF comes from a sketch, not from the solid: export the sketch whose outline you want cut.
Here that is `Profile`, the L before the bends were rounded: the bends are fillets on the solid,
so the DXF has six straight lines, 50 × 40 mm. That is the cutter's job for a template or a
side plate; for the bracket's own flat pattern you would model it as sheet metal.

## Spec

1. Save the design (File › Save), then export `L-bracket.step` with **Stamp** on.
2. Export the sketch `Profile` as `profile.dxf`, in millimetres.
3. Run Verify Export on the STEP. It must say `match`; if you change and save the design after
   exporting, it says `changed` and you export again.

Hand in both files.

## Hints

### Concept

A file sent out is a snapshot. The stamp is what lets you answer "is the supplier's file the
current design?" without opening it.

### Command

File › Export › CAD & 2D › STEP… (tick Stamp). In the browser, right-click the sketch `Profile` › Export
DXF. File › Verify Export, then pick the STEP.

### Show me

[Watch the DXF export](script:hint-dxf)

## Agent variant

```prompt
Save the design, export the whole part as L-bracket.step with the provenance stamp, export the
sketch Profile as profile.dxf in millimetres, then verify the STEP against the saved design and
tell me the status and the STEP's volume as SolidCraft measures it when it reads the file back.
```

The volume the agent reports should be the design's, 25,065.73 mm³.

## Stretch

Export the profile again with `layers: roles` and joined loops (closed polylines), which most
laser software prefers; give the bracket a face name map so a supplier's CAM sees `Mounting face`
instead of a generated face name.

## Format notes

- Both files are `artifact` items. STEP: `as: step` with `verify_export` (run headless by the
  checker against the handed-in design, file.verify_export is read-only and reads local files
  only), the header schema, and a re-measure (`solidcraft-cli eval L-bracket.step` reads a STEP
  as a design). DXF: `as: dxf`, read as text: entity counts, `$INSUNITS`, extents.
- reference.json writes the files with relative paths; the runner runs fixtures with
  `--script-relative` in a scratch folder and checks the files it finds there.
- A STEP read back has `material: Default` (density 1.29): mass is not a STEP property, so the
  check uses volume.
