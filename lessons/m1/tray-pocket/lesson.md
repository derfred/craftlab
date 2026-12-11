---
id: m1.tray-pocket
title: A tray pocket from projected edges
module: m1
level: L1
minutes: 20
skills: [sketching on a face, projected edges, offset, sketch text]
requires: [m1.gasket]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Turn the given block into a tray by sketching on its top face, offsetting the face's edges inwards
and cutting a pocket. The pocket follows the block when the block changes, because its outline
comes from the block's edges, not from numbers.

## Coming from another CAD tool

When you sketch on a face, SolidCraft brings the face's edges into the sketch at once, as linked
(purple) geometry: there is nothing to project for its outline. For other edges, Project (SKETCH
tab) does the same. Offset works on a whole chain at once and makes one dimension for it, which you
can name like any other.

## Spec

The start file is a 80 × 60 × 10 mm block with R8 vertical corners, centred on the origin, made
from the parameters `length` (80 mm), `width` (60 mm) and `height` (10 mm).

Cut a pocket 4 mm deep into the top face, leaving a 3 mm wall all round. The pocket's corners are
then R5.

(Drawing: top view, the block outline and the pocket outline 3 mm inside it; section, the pocket
4 deep, floor 6 above the bottom.)

| Named dimension | Value | Drives |
|---|---|---|
| `wall` | 3 mm | the offset from the block's edges |
| `depth` | 4 mm | the pocket's depth |

The check changes `length` to 100 mm (the pocket must follow the block) and `wall` to 5 mm on a
copy of your design.

## Hints

### Concept

Sketch on the top face, then Offset its edges inwards by `wall = 3`. A pocket drawn as its own
rectangle with numbers looks the same and stays 74 mm long when the block grows.

### Command

Create Sketch, then click the top face. Offset (SKETCH › MODIFY), pick one edge of the outline
(the whole chain comes with it) and click inside. Finish Sketch, Extrude the inner region, Cut, 4
mm into the part.

### Show me

[Watch the edges being offset](script:hint-offset)

## With the Assistant

```prompt
The open design is a block. Sketch on its top face, offset the face's outline 3 mm inwards with
the offset dimension named wall, and cut the inner region 4 mm deep with the depth named depth, so
the pocket follows the block when length or width change.
```

An agent often draws a new rectangle with coordinates instead: run the check and look at the
`longer` change test.

## Stretch

Engrave `SC` on the pocket floor: Text (SKETCH › CREATE), 10 mm high, starting at (−12, −5) in a
sketch on the floor, cut 1 mm deep. The built-in font is used unless you pick another.

## Format notes

- reference.json and wrong/*.json repeat start.json's eight commands, so each builds alone with
  `solidcraft-cli eval`. The format doesn't say whether reference.json includes the start; I'd make
  it explicit, for example `extends: start.json` at the top of the script, or a rule that the
  nightly run builds start.json first.
- The Stretch's volume depends on the font's outlines (built-in Liberation Sans on 0.59.0):
  measured, not derived, and a different font fails it. A check that says "some text engraved,
  1 mm deep" would need a kind like `removed_volume: {between: [40, 100]}` or a sketch-text kind
  (`sketch.inspect` lists texts? not verified).
- Sketching on a face in a command script: `sketch.create {plane: {face: [0, 0, 10]}}` projects
  the face's edges itself; a following `sketch.project` of the same face is refused (`already
  projected into this sketch: face`). The cut must be `direction: negative`, or it reports "the cut
  removes no material" as a warning, not an error, and the run still succeeds.
