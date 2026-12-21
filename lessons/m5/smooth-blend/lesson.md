---
id: m5.smooth-blend
title: A blend without a kink
module: m5
level: L2
minutes: 15
skills: [Zebra Analysis, Curvature Map, Continuity Analysis, curvature-continuous fillets]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Make the front edge of a palm rest blend into its faces without the visible kink that a round
fillet leaves in reflections. You learn to see continuity with Zebra and Curvature, to measure it
with Continuity Analysis, and to make a curvature-continuous fillet.

## Coming from another CAD tool

A round fillet meets its faces tangent (G1): no edge, but the curvature jumps from zero to
1/radius, and reflections show a kink. **Zebra Analysis** (Inspect) makes that visible as stripes
that bend sharply at the seam; **Curvature Map** shows the jump as a colour step. **Continuity
Analysis** puts a number on each seam: its order (G0 to G4) and the size of each jump. The Fillet
feature's **Continuity** set to Curvature (G2) (between flat faces along straight edges) gives G2 or
better.

## Spec

The start file is a block 60 × 40 × 20 mm with a fillet `blend_r` (8 mm) on its top front edge.
Make that blend curvature-continuous: both seams G2 or better, the same setback `blend_r` on each
face, and nothing else changed.

| Parameter | Value | Drives |
|---|---|---|
| `blend_r` | 8 mm | the blend's setback on the top and the front face |

The check measures continuity across both seams, and builds your design at `blend_r` = 12 mm.

## Hints

### Concept

Look first: Zebra on, orbit slowly, and watch the stripes where the blend meets the top. Then
measure the seam with Continuity Analysis and read its order. Then change the fillet's type; the
setback stays `blend_r`, so the blend's footprint doesn't move.

### Command

**Zebra Analysis** and **Continuity Analysis** (Inspect, Surface Quality; click a seam for its
numbers). Edit the fillet (double-click it in the timeline) and set **Continuity** to Curvature (G2);
the switch puts 2 mm in its Equivalent Radius, so type `blend_r` there again.

### Show me

[Watch the stripes before and after](script:hint-zebra)

## With the Assistant

```prompt
Make the fillet on this block's top front edge curvature-continuous (G2) without changing its
setback (blend_r). Measure both seams with inspect.continuity before and after and tell me each
seam's order and curvature jump.
```

Expect "g1, curvature jump 0.125 /mm" before (1/8 mm) and "g3, jump 0" after.

## Format notes

- **Check kind `continuity`** (provisional): `inspect.continuity` on the edges nearest the given
  points; each edge's `order` must be at least `min_order`. It is read-only for the design but
  shades the seams in the view: the checker should run it on its own copy, or turn it off after
  (`clear: true`).
- The edge points differ per change test (the seams move with `blend_r`), so `expect` repeats the
  `continuity` item with its own points. A target like "the edges bounding the face made by
  feature X" would be sturdier than points; the format has no such selector yet.
- **Volume is the same for both fillet types**: SolidCraft's curvature fillet keeps the round
  fillet's cross-section area for the same setback (measured equal to 0.0001 mm³ on 0.59.0), so
  volume can't tell them apart; continuity and the face type can.
