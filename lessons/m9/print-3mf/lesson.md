---
id: m9.print-3mf
title: Print the bracket on its side
module: m9
level: L2
minutes: 20
skills: [print face, 3MF export, Send to Slicer, print orientation]
requires: [m3.l-bracket]
spec_from: m3.l-bracket
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
hand_in:
  kind: file
  accept: ["*.3mf"]
  runs_learner_code: false
---

## Goal

Get the bracket ready to print in the orientation that makes it strong: lying on its side, so
the L profile is in each layer and no layer line runs across the bend. Mark that face as the
body's print face, export a 3MF and, on the desktop, send it to your slicer.

## Coming from another CAD tool

The print orientation is stored on the body, not chosen in an export dialog each time: **Set
Print Face** marks the face the part should stand on, and every 3MF, STL or Send to Slicer lays
it down on that face, at z = 0. A 3MF carries its unit (millimetres) and one object per body, so
the slicer neither guesses the scale nor loses names. **Send to Slicer** finds the slicers
installed on the desktop and opens the file in one; in the browser the 3MF is downloaded instead.

## Spec

- Set the print face of `Bracket` to one of its two flat sides (the faces that show the L
  profile, at x = ±30).
- Export the bracket as 3MF with "lay on print faces" on, and hand in the file.
- Desktop: Send to Slicer, look at it on the bed, and slice it (not graded).

Why the side: standing on its base, every layer crosses the bend between base and upright, the
weakest direction of a print; on the back of the upright, the base becomes a 50 mm wall with the
same problem. On its side the L profile and the gusset's triangle are in every layer, the bend
and the gusset print without overhangs, and all four holes print horizontally, which is fine
at Ø6.6.

## Hints

### Concept

Pick the orientation for strength first, then check overhangs. The bend, the gusset and the
holes are the features that care; on the side the bend and the gusset are in the layer plane
and the holes are bridged.

### Command

Right-click the side face › Print Face. Then File › Export › Mesh › 3MF…, or File › Send to Slicer.

### Show me

[Watch the print face being set](script:hint-print-face)

## Agent variant

```prompt
Set the print face of the body Bracket to its flat side at x = -30 (the face that shows the L
profile), then export a 3MF named bracket.3mf with the bodies laid on their print faces. Report
the 3MF's bounding box height and footprint. Don't change the geometry.
```

Check the agent's numbers against the spec: 60 mm tall, a 50 × 40 mm footprint.

## Stretch

Add a print face to a second body in a multi-body part and send both; then send as STEP to a
slicer that reads it, and compare the slicer's own tessellation with the 3MF's.

## Format notes

- The 3MF is an `artifact` with `as: 3mf`; the check reads the model file inside it (unit,
  objects, mesh bounding box and volume). The mesh is exported at standard quality: its volume
  is 25064.52 mm³ against 25065.73 exact; the tolerance is 0.5 % so a finer or coarser export passes too.
- The fixtures are graded on a 3MF the runner exports from the saved fixture with
  `solidcraft-cli exec --in fixture.sc file.export_3mf '{"path": ..., "lay_on_print_faces": true}'`.
  `solidcraft-cli run --in x.sc --out x.3mf` does not lay bodies on their print faces.
- Web: Send to Slicer offers only the browser slicer integration; the 3MF download is what is
  checked. Not verified that File › Export › 3MF is in the web build.
- The footprint is compared as an unordered pair because the export may turn the part about z.
