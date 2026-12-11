---
id: m6.ergonomic-handle
title: An ergonomic handle
module: m6
level: L3
minutes: 40
skills: [surface loft through sections, tangent patch caps, continuity analysis, fully constrained sections]
requires: [m6.walls-and-caps]
runs_in: [web, desktop]
start: {by-hand: blank, assistant: blank, reviewer: review-start.json}
variants: [by-hand, assistant, reviewer]
---

## Goal

Model a tool handle as a smooth surface through four cross-sections, close both ends with caps
that meet the sides tangentially, and stitch it into a solid. You learn to judge a freeform shape
by its seams (continuity) and by comparison with a reference, since no formula gives its volume.

## Coming from another CAD tool

A loft through elliptical sections and two tangent end caps is built as in other tools. What is
different is how you check it. Continuity Analysis (Surface tab, Inspect) measures every seam
and names its order, G0 to G4, so "is the cap tangent?" has a yes-or-no answer instead of a
zebra-stripe judgement. And a section sketch must be fully constrained: an ellipse whose centre
is free can slide when its size changes, and the loft turns lopsided without any error.

## Spec

The handle runs along +X from the origin, 110 mm between its end sections. Each section is an
ellipse in a plane parallel to YZ, centred on the X axis, wide along Y:

| Section | X position | Half-width (Y) | Half-height (Z) |
|---|---|---|---|
| Butt | 0 | 14 mm | 11 mm |
| Grip | 0.35 · `L` | `grip_a` | `grip_b` |
| Neck | 0.7 · `L` | 15 mm | 12 mm |
| Nose | `L` | 13 mm | 10 mm |

Surface-loft the four sections in order into a body named `Handle`. Close each end with a patch
that is tangent (G1) to the loft, then stitch the three bodies into one solid named `Handle`.

| Parameter | Value | Drives |
|---|---|---|
| `L` | 110 mm | the length between the end sections |
| `grip_a` | 17 mm | the grip section's half-width |
| `grip_b` | 13 mm | the grip section's half-height |

The check changes `grip_a` to 19 mm and `grip_b` to 15 mm, one at a time, on a copy, and
compares each result with the reference handle built with the same value.

Drawing: side and top view with the four section planes marked, and the four ellipses drawn
true size beside them. (spec.svg not drawn yet.)

## Hints

### Concept

Four sketches, each one ellipse, centred on the origin of its plane: pin the centre to the
origin (Coincident), or a size change moves it. The loft passes through them in order. The caps
are patches on the loft's open end edges; asking for G1 makes them dome outwards so they meet
the sides without a crease.

### Command

Create Sketch on YZ with an offset of `0.35 * L` (and so on) for each section; Ellipse.
Surface tab: **Surface Loft**, then **Patch** with Continuity G1 on each end edge, then
**Stitch**. **Continuity Analysis** shows every seam's order; both cap seams should read G1 or
better.

### Show me

[Watch the sections and the loft](script:hint-loft) ·
[Watch a tangent cap and the continuity check](script:hint-caps)

## With the Assistant

```prompt
Build an ergonomic handle along +X as a surface loft through four ellipses in planes parallel to
YZ, centred on the X axis: at x = 0 half-axes 14 × 11 mm, at x = 0.35·L grip_a × grip_b, at
x = 0.7·L 15 × 12 mm, at x = L 13 × 10 mm (half-width along Y first). Parameters: L = 110 mm,
grip_a = 17 mm, grip_b = 13 mm. Pin each ellipse's centre to its sketch origin. Close both ends
with G1 patches and stitch everything into one solid named Handle.
```

Then run the check. The usual misses: caps patched with G0 (flat ends: the continuity item
fails), or ellipse centres left free (the change tests fail, the comparison shows a lopsided
grip). Ask the Assistant to run Continuity Analysis itself and to report each seam's order.

## Agent as reviewer

Open the review file (a handle with one cap made carelessly) and ask:

```prompt
Review the Handle body for seams that are not tangent. Run Continuity Analysis on it, then save
every seam below G1 as a named selection called "Not tangent". Do not change the design.
```

The check compares the named selection with what Continuity Analysis finds: the one seam of the
flat nose cap, nothing else.

## Stretch

Bend the handle: replace the loft by a **Surface Sweep** of the butt ellipse along an arc in the
XZ plane (radius 300 mm), scaled down to the nose section. Not graded.

## Format notes

- `continuity: {body, min_order}`: every measured seam of the body is at
  least that order. Answered by `inspect.continuity` (read-only apart from viewport shading;
  the checker passes `clear: true` afterwards or runs on a copy). Edges where faces do not meet
  are `skipped` by the command and do not count.
- `compare: {with: reference, body, max_deviation}`: the checker builds
  reference.json into a `.sc` at build time; at check time, on a copy of the learner's design,
  it runs `component.insert_design {path, parameters}` and `inspect.compare {a: body, b:
  <inserted body>}`. The inserted body's name comes from the insert's `created_bodies`. In a
  change test the same parameter values go to `insert_design`'s `parameters`, so the learner's
  and the reference's handle are compared at the same value.
- The volume target is measured, not derived; the sanity bound says why it is plausible.
- The reviewer variant has its own start file (review-start.json: the nose cap is G0) and grades a
  structured answer in the design: a named selection, `start: {reviewer: …}` in the front matter and
  `answer: {selection: {name, equals: {continuity_below: {body, order}}}}`, answered by
  `named_selection.list` and `inspect.continuity`. The inner shape of `selection` (`name`,
  `equals: {continuity_below}`) is still provisional; the review convention's findings would be the
  closer fit if this variant is reworked.
- `L` is deliberately not change-tested: Patch stores its edge picks as points, and a cap at
  x = L is lost when L changes (`Nose cap: invalid input: no edge at [110, -13, 0]` on 0.59.0).
- The demo shows two sections being drawn and skips the other two. Provisional script action
  `cut_to: {reference_until: N}`: runs the reference's first N commands offscreen and cuts the
  video there, so a repeated step need not be watched twice (`run` is allowed only in setup and
  start).
