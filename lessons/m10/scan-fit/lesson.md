---
id: m10.scan-fit
title: Model a part to fit its scan
module: m10
level: L3
minutes: 30
skills: [point cloud insert, Align Scan, measuring a scan, deviation as the acceptance test]
requires: [m10.mesh-to-solid, m5.target-mass]
runs_in: [desktop]
start: file:scan.xyz
variants: [by-hand, assistant]
---

## Goal

Insert a 3D scan of a worn spacer block, align it to the origin, and model a parametric part that
lies on the scan within a tenth of a millimetre. You choose the sizes by measuring the scan; the
check grades how well your part fits it, not whether you typed the numbers we had in mind.

## Coming from another CAD tool

A point cloud joins the design as points only, never as a body, so it doesn't get in the way of
features. Align Scan moves it so a plane, a direction and an origin you pick on it land on the
design's own planes. Point Cloud Deviation then measures every scan point against a body: mean,
RMS and worst distance, signed outside or inside the material. That number is the acceptance test
here, as it would be when you reverse-engineer a real part.

## Spec

`scan.xyz` holds about 13,600 points, in mm, of a rectangular block with one round through hole.
The scan was taken with the block lying flat but turned on the table and away from the origin.

1. Insert the scan and align it: its bottom face on XY, its long edge along +X, the corner at the
   left of that edge on the origin.
2. Measure the block and the hole on the aligned scan, and model them with these parameters. Round
   what you measure to the nearest 0.5 mm; the scan's noise is about 0.03 mm.

| Parameter | Drives |
|---|---|
| `length` | the block's size along X |
| `width` | along Y |
| `height` | along Z |
| `bore_d` | the hole's diameter; the hole stays centred |

The check measures the scan against your body: RMS distance at most 0.1 mm, no point farther than
0.3 mm, and at least 98% of points within 0.1 mm. It also changes `length` by +10 mm on a copy and
expects the hole to stay centred.

## Hints

### Concept

Align first, measure second: on the aligned scan the block's sizes are its bounds. The hole's
diameter is the distance across the ring of points inside it. A scan's points sit on both sides
of the true surface, so a fit that is right has a mean signed distance near zero.

### Command

Point Clouds (Insert tab), Align Scan with XY as the Primary plane, a Direction of two points from
the near corner along the long edge (Ctrl adds the second), and that corner as the Origin. Measure with Measure on the points. Box and Hole for
the part, then Point Cloud Deviation (Inspect) to see your own score before the check does.

### Show me

[Watch the scan being aligned](script:hint-align) · [Watch the deviation being measured](script:hint-deviation)

## With the Assistant

```prompt
The design holds a point cloud named Scan of a rectangular block with one round through hole.
Align it with scan.align so its bottom face is on XY, its long edge runs along +X and the corner at
the start of that edge is at the origin. Then measure the cloud and model the block with the
parameters length, width, height and bore_d (sizes rounded to 0.5 mm), the hole centred and going
through. Finally run pointcloud.deviation of Scan against the block and report rms_mm and
max_abs_mm.
```

What to look for: an agent that skips alignment and models where the points are can still score
well, but its block is turned 12° and far from the origin; the spec asks for the aligned frame, and
the size check, which reads the body's box, fails. An agent that types the bounds unrounded
(60.04) passes; one that guesses the hole as 21 mm fails the deviation check.

## Format notes

- Check kind `cloud_deviation`: `pointcloud.deviation {cloud, body}` (read-only:
  "nothing changes"), thresholds on `rms_mm`, `max_abs_mm`, `within_tolerance_fraction` at a
  given `tolerance`. This is a requirement check: the learner picks the sizes.
- The spec doesn't give the sizes, so `params` can't check values, only that the names exist and
  drive the model. The size check uses a band (`bbox` with `tol: 0.6`) rather than exact numbers.
- `scan.xyz` is synthetic: `make_scan.py` (stdlib Python, seed 7) samples the faces of a
  60 × 40 × 15 mm block with a Ø20 mm hole, adds normal noise of σ = 0.03 mm, turns it 12° about Z
  and moves it to (100, 50, 0). Regenerating gives the same bytes.
- `runs_in: [desktop]` until point clouds are confirmed in the web build; nothing in the lesson
  needs the Assistant.
- The reference aligns with fixed points (the true corner and edge direction, known from the
  generator). A learner picks them on the cloud, so their alignment is off by up to the noise; the
  thresholds leave room for that (reference RMS 0.030, max 0.124).
