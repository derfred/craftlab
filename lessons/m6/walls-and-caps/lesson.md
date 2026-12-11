---
id: m6.walls-and-caps
title: Walls, caps and a stitch
module: m6
level: L3
minutes: 25
skills: [surface extrude, patch, stitch, open and closed bodies]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Build a closed solid out of surfaces only: side walls, a bottom and a top, stitched together.
You learn what an open surface body is, why it has no volume, and the moment it becomes a solid.

## Coming from another CAD tool

Surface bodies work as in other history-based tools: they have area but no volume, and sewing
them along shared edges makes a solid once no edge is left open. Two things to know here. The
Browser and Measure show a surface body as **open** and leave it out of the volume and mass
totals, so a missing face is easy to spot. And Stitch keeps the name of the first body you list,
so list the walls first if you want the solid to be called `Block`.

## Spec

A block with rounded vertical corners: a rounded rectangle 60 × 40 mm with 8 mm corner radii,
30 mm tall, bottom on the XY plane, centred on the origin. Build it from surfaces:

1. the four walls and four corner rounds as one Surface Extrude of the outline, 30 mm up;
2. a flat Patch on the bottom and one on the top;
3. Stitch the three bodies into one solid named `Block`.

| Parameter | Value | Drives |
|---|---|---|
| `w` | 60 mm | the length (X) |
| `d` | 40 mm | the width (Y) |
| `h` | 30 mm | the height, and where the top patch sits |
| `r` | 8 mm | the corner radius |

The check changes `w` to 80 mm and `h` to 20 mm on a copy and expects the block to close again
both times. A top patch made from picked edges does not follow `h` (see the hints).

Drawing: top view of the rounded rectangle with `w`, `d` and `r`; side view with `h`. (spec.svg
not drawn yet.)

## Hints

### Concept

A solid is a closed set of faces. Make the walls as an open tube, close each end with a flat
face, then sew the three together. Until the last step, Measure shows no volume at all: that is
correct, not a mistake.

### Command

Surface tab: **Surface Extrude** for the walls, **Patch** for the bottom and the top, **Stitch**
to sew them. Patch can fill a closed sketch region or a loop of picked edges. Use sketch regions
here: a patch on picked edges stays where it was picked when `h` changes, so the change test
fails. Sketch the top outline on a plane offset by `h`.

### Show me

[Watch the walls and the bottom being made](script:hint-walls) ·
[Watch the stitch turn three surfaces into a solid](script:hint-stitch)

## With the Assistant

```prompt
Using surface features only, build a closed solid named Block: a rounded rectangle w × d with
corner radius r, extruded h as a surface, a flat patch on the bottom and on the top, stitched
into one solid. Add the parameters w = 60 mm, d = 40 mm, h = 30 mm, r = 8 mm and drive every
size from them. Make both patches from sketch regions, not from picked edges.
```

Run the check. If the Assistant used a solid Extrude, the shape passes but the advice item tells
you; ask it to rebuild the block from surfaces. If the `h` change test fails, look at the top
patch: an agent often patches the loop of top edges, which stays at 30 mm.

## Stretch

Make an open cup instead: stitch only the walls and the bottom, then **Thicken** that open body
2 mm inward into a new solid. The cup's volume is the block's less a 56 × 36 × 28 mm inner
block with 6 mm corner radii.

## Format notes

- `body_count` needs to say which kind of body: this lesson must see three open surface bodies
  in a wrong attempt and one solid in a right one. Provisional: `body_count: {solid: 1,
  surface: 0}`. eval reports `closed` per body, so the checker can count both.
- `closed: <body>` (provisional kind): the named body is a closed solid. Answered by eval's
  `closed` (inspect.measure).
- `advice.when.feature_absent` takes a list here (all must be present). The feature type names
  (`SurfaceExtrudeFeature`, `PatchFeature`, `StitchFeature`) come from eval's timeline.
- The stretch builds a second body next to the open surface; its check names the body by what
  it is (`the closed body`) rather than by name, because Thicken has no body name field.
  Provisional: `body: {closed: true}` as a body selector.
