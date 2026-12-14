---
id: m9.gdt-datums
title: Datums and feature control frames on the bracket drawing
module: m9
level: L3
minutes: 30
skills: [datum features, feature control frames, GD&T standard, model-based definition]
requires: [m9.bracket-drawing]
spec_from: m3.l-bracket
runs_in: [web, desktop]
start: start.json
variants: [by-hand, reviewer]
---

## Goal

Add the geometric tolerances that make the bracket's mounting faces mean something: the bottom
face as datum A, held flat; the back of the upright as datum B, square to A. You learn how
SolidCraft attaches datums and frames to model edges in a view, and that it refuses a frame
whose grammar is wrong.

## Coming from another CAD tool

The frames follow ISO 1101 or ASME Y14.5, chosen per drawing (ISO by default on an A-size
sheet). A datum feature or frame is attached to a model edge as a view shows it (a face seen
edge-on shows as an edge) or to a size dimension; it keeps that reference by name, so it follows
the model. SolidCraft checks the grammar as you add: a perpendicularity frame without a datum,
or naming a datum letter the drawing does not have, is refused there and then.

## Spec

The start file has the bracket and its drawing with the standard views and a filled title block.
Add:

| Item | Attached to | Value |
|---|---|---|
| Datum feature A | the flat bottom face of the base (seen edge-on in the front view, where it meets the outside bend) | |
| Datum feature B | the back face of the upright (seen edge-on in the right view) | |
| Flatness | the bottom face | 0.05 mm |
| Perpendicularity | the back face of the upright | 0.1 mm, relative to A |

Keep the drawing clean: Check Drawing must still find nothing.

## Hints

### Concept

Datums first, frames second, because a frame names datum letters that must already exist.
Flatness is a form tolerance and takes no datum; perpendicularity is an orientation tolerance
and needs one.

### Command

In the drawing: Annotate › Datum Feature, then Annotate › Feature Control Frame. Pick the edge
in the view, place the box, choose the characteristic and tolerance, and add datum letters.

### Show me

[Watch datum A and the flatness frame](script:hint-datum) ·
[Watch a frame being refused](script:hint-refused)

## Agent as reviewer

Once your frames are on, ask the Assistant to review them:

```prompt
Review the GD&T on the drawing "Bracket drawing" of this bracket. For each datum feature and
feature control frame, say which face it controls, whether the characteristic and the datum
references make sense for a bracket that is bolted down through its base and carries a part on
its upright, and what you would change. Do not change the drawing.
```

This review is not graded (an opinion cannot be checked without a judge). Compare its answer
with the Concept hint, and note whether it noticed that the holes have no position
tolerance yet (the Stretch).

## Stretch

Give the four holes a position tolerance of Ø0.2 relative to A and B, attached to their Ø6.6
dimensions. Then put the same datums and frames on the model itself (Inspect › Annotation Plane,
then model datum features and frames), which is model-based definition: the annotations then
travel with the STEP export.

## Format notes

- The check needs a read-only list of a drawing's datum features and frames. SolidCraft 0.59.0
  has none: `drawing.inspect` lists views, dimensions, notes and balloons but not GD&T, and
  `drawing.gdt.frame.inspect` / `drawing.gdt.datum.inspect` need an id. The records are in the
  saved file, so the headless checker reads them from `solidcraft-cli textconv design.sc`
  (the drawing's `datum_features` and `feature_frames`); a `drawing.gdt.list` command is the
  proposed fix upstream. In the web app the check can't read them yet.
- Which face a frame controls is stored as an edge between two named faces; the check grades the
  characteristic, tolerance and datum letters, not the face, until there is a reliable way to
  say "the face seen edge-on" from the record.
- reference.json uses the `{"$view": "<label>"}` placeholder (see `m9.bracket-drawing`).
- The reviewer variant is ungraded: its answer is free text about intent. A structured answer
  (frames the agent would change, by id, in a design property) could be graded later.
