---
id: m6.blend-and-match
title: Blend, match and read the seams
module: m6
level: L3
minutes: 35
skills: [blend surface, match surface, curvature continuity, thicken]
requires: [m6.walls-and-caps]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Join three separate surface strips into one smooth skin: bridge a gap with a blend, pull a
loose strip onto its neighbour with Match, and prove both seams are curvature-continuous (G2)
before you thicken the skin into a 2 mm part.

## Coming from another CAD tool

Blend and Match do what you expect: Blend builds a new surface between two edges, Match rebuilds
an existing surface's edge so it meets another. Each takes a continuity per end, G0 to G3. What
is different is the proof: Continuity Analysis reports each seam's order from the exact faces,
so "smooth enough" is a number. And Thicken tells you why it refuses: a G1 blend here bends so
tightly that a 2 mm wall would fold, and the message says how thin the wall must be.

## Spec

The start file holds three open surface strips, 40 mm wide (Y from −20 to 20):

- `Low`: flat, at Z = 0, from X = −60 to −15;
- `High`: curved, from X = 15 (Z = 25) to X = 60 (Z = 34);
- `Lip`: curved, from X = 63 to 90, starting 3 mm short of `High` and a little below it.

Make one skin and a solid from it:

1. **Blend** `Low`'s edge at X = −15 to `High`'s edge at X = 15, G2 at both ends, stitched:
   the result is one surface body named `Ramp`.
2. **Match** `Lip` to `Ramp`'s edge at X = 60, order G2, then **Stitch** `Lip` into `Ramp`.
3. **Thicken** `Ramp` by `skin` into a new solid, and rename it `Skin`.

| Parameter | Value | Drives |
|---|---|---|
| `skin` | 2 mm | the thickness of `Skin` |

The check reads the seams of `Ramp` (three, all at least G2), measures `Skin`, and changes
`skin` to 3 mm on a copy.

Drawing: a side view (XZ) of the three strips with their end heights. (spec.svg not drawn yet.)

## Hints

### Concept

A blend's continuity at each end decides how much of the neighbouring surface it repeats: G1
the tangent, G2 the curvature too. Match moves only one boundary of the strip; its far edge
stays put. A seam you cannot see in shaded view still shows in Continuity Analysis and in the
Zebra stripes.

### Command

Surface tab: **Blend Surface** (pick an edge on each body; Continuity G2, G2; Stitch on),
**Match Surface** (the body to change, the target body, an edge of the target; order G2),
**Stitch**, then **Thicken** and Rename. Check with **Continuity Analysis** on `Ramp`.

### Show me

[Watch the blend and its seams](script:hint-blend) ·
[Watch the lip being matched](script:hint-match)

## With the Assistant

```prompt
The design has three surface strips: Low, High and Lip. Blend Low's free edge at x = −15 to
High's edge at x = 15 with G2 at both ends, stitched, as a body named Ramp. Match Lip to Ramp's
edge at x = 60 with order G2 and stitch Lip into Ramp. Add the parameter skin = 2 mm, thicken
Ramp by skin into a new solid and name it Skin. Then run Continuity Analysis on Ramp and tell me
each seam's order.
```

Compare its seam report with the check's. If Thicken fails, read the error with the Assistant:
it usually means a blend was made G1 and curves too sharply for the wall.

## Stretch

**Fair** the matched `Lip` face (strength 1, 20 iterations, keep edges on) and show that the seam
to `Ramp` is still G2 afterwards.

## Format notes

- `continuity` gets a `seams` count here: a lip that was never matched is not joined to the
  ramp, so its seam is not measured at all and `min_order` alone would pass. Provisional:
  `continuity: {body, min_order, seams}`, where `seams` is the number of measured edges
  (`summary.edges` of `inspect.continuity`).
- `body_count: {solid: 1, surface: 1}` as in m6.walls-and-caps.
- The volume target is measured (no closed form for a thickened freeform skin); the sanity bound
  uses the measured area of `Ramp`.
- The stretch has a `feature_present` check on FairFeature; the format only has
  `feature_absent` in advice. Provisional: `feature_present: <type>` as a check kind.
