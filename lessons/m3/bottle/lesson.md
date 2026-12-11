---
id: m3.bottle
title: A bottle with an embossed label
module: m3
level: L2
minutes: 35
skills: [revolve, fillet before shell, shell with an open face, text in a sketch, emboss on a cylinder]
requires: [m3.flanged-bushing]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a 2 mm-walled glass bottle from one revolved section, round it, hollow it through the
neck, and raise the word CRAFT 1 mm off its side. The order of fillet and shell is the lesson.

## Coming from another CAD tool

Shell works as you expect: pick the faces to open and a wall thickness. Round the outside
first, so the inside follows the rounds. Emboss raises (or, as Deboss, sinks) a sketch's
profiles onto a face, including a cylinder: draw the text flat on a plane through the axis (YZ, so it
reads from +X) and Emboss wraps it onto the wall.

## Spec

The drawing is described here (no spec.svg yet).

- **Section (revolved about Z):** body Ø60 mm, 90 mm tall from z = 0; a straight conical
  shoulder up to a neck Ø26 mm at z = 110; the neck straight up to z = 125.
- **Rounds:** R6 mm round the base edge; R15 mm where the body meets the shoulder.
- **Shell:** 2 mm wall, open at the top of the neck.
- **Label:** the word `CRAFT`, built-in font, 10 mm capital height, centred on the +X side of the
  body with its middle at half the body height; embossed 1 mm outwards.
- **Material:** glass.

| Parameter | Value | Drives |
|---|---|---|
| `body_d` | 60 mm | the body's diameter |
| `body_h` | 90 mm | the straight body's height; the label stays at half of it |
| `shoulder_h` | 20 mm | the shoulder's height |
| `neck_d` | 26 mm | the neck's outside diameter |
| `neck_h` | 15 mm | the neck's height |
| `wall` | 2 mm | the shell's wall |

The check also rebuilds a copy with `body_h` = 110 mm and one with `wall` = 3 mm.

## Hints

### Concept

Solid first, then hollow. The section is a closed outline from the axis out and back. Fillet the
base and shoulder edges while the bottle is solid; then Shell with the neck's top face removed.
Last, a sketch on the YZ plane holds the text, and Emboss lays it onto the
cylinder.

### Command

Sketch (XZ), Revolve (Axis Z), Fillet ×2, Shell (remove the top face), Sketch + Text, Emboss
(face: the body's cylinder, depth 1), Physical Material.

### Show me

[Watch the shell after the fillets](script:hint-shell) ·
[Watch the text embossed on the cylinder](script:hint-emboss)

## With the Assistant

```prompt
Build a glass bottle: revolve a section about Z with a Ø60 body 90 mm tall, a conical shoulder up
to a Ø26 neck at z = 110, neck to z = 125. Fillet the base edge R6 and the body-shoulder edge R15,
then shell it 2 mm with the neck top open. Emboss CRAFT (10 mm, built-in font) 1 mm out of the +X
side, centred at half the body height. Parameters: body_d, body_h, shoulder_h, neck_d, neck_h, wall.
```

What to look for: an agent that shells before filleting gets a sharp inside corner and the volume
is off; one that debosses gets a bottle 60 mm across in X instead of 61 mm. Both show in the check.

## Stretch

Split the finished bottle in two along the YZ plane, for printing a see-through model in two
halves. The stretch set expects two bodies with the same total volume, both in glass. Watch the
material of the second half.

## Format notes

- **Measured targets.** The revolve and the base round are exact by hand (Pappus); the R15
  round between a cylinder and a cone, the shell and the text are measured from reference.json
  on 0.59.0, each with a worked-out sanity bound in check.yaml.
- **`bbox` as min/max.** The emboss is graded through the bounding box: it is the only thing that
  reaches y = −31. A size-only bbox (`orientation: any`) can't see which side the label is on;
  used `bbox: {min, max}` with fixed placement.
- **SolidCraft finding:** `solid.split_body` on 0.59.0 leaves the new half (`Bottle (1)`) in the
  Default material (1.29 g/cm³) although the original was glass. The stretch check grades the
  mass, so the learner has to assign the material again; the lesson says to watch for it. If
  this is a bug and gets fixed, the stretch's advice becomes moot but the check still holds.
- **Stretch reference.** `stretch-reference.json` (provisional, as in `m3.heat-sink`) splits the
  bottle and assigns glass to `Bottle (1)` again.
- **`inspect.holes` on a shelled revolve** reports the inside of the body as a Ø56 "hole" and,
  for `wrong/shell-first.json`, puts the mouth's entry point at z = −99.23 instead of 125. The
  `open-neck` check therefore matches the mouth by diameter and axis only.
