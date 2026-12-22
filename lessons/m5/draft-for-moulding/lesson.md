---
id: m5.draft-for-moulding
title: Check a part's draft for moulding
module: m5
level: L2
minutes: 20
skills: [Draft Analysis, the Draft feature, neutral plane and pull direction, draft on a cylinder]
requires: [m3.bottle]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Find the faces of a moulded cover that would stick in the mould, and give them draft. You learn
to read Draft Analysis for a pull direction and to add draft that follows a parameter.

## Coming from another CAD tool

**Draft Analysis** (Inspect) shades each face by its angle to the pull direction you give
(default +Z) against a minimum angle (default 1°): faces that open towards the pull, faces with
too little draft, faces with undercut. It shades the view only. The **Draft** feature (Modify)
tilts faces about a neutral plane; the angle field takes an expression. A cylinder drafted becomes
a cone.

## Spec

The start file is a cover 60 × 40 × 20 mm with a Ø12 boss on top, to be moulded with the pull along
+Z and the parting line at the bottom face. Three of its four sides already have draft, from the
parameter `draft` (1.5°). Give **every side face** draft `draft`, opening towards +Z:

- the remaining side face, with the neutral plane at the bottom (z = 0);
- the boss's round face, with its neutral plane at the cover's top (z = 20).

| Parameter | Value | Drives |
|---|---|---|
| `draft` | 1.5° | the draft of every side face |

The check measures the angle of every face that isn't horizontal, and also builds your design at
`draft` = 3° and expects every side face at 3°.

## Hints

### Concept

Turn on Draft Analysis with pull +Z and 1°: the faces shaded as "too little" are the ones to fix.
A face's draft is measured from the pull direction; a vertical face has none. The boss's draft is
taken about the cover's top, where the boss starts, so it doesn't change where the boss meets the
cover.

### Command

**Draft Analysis** (Inspect, Check). **Draft** (Model, Modify): pick the face, Neutral plane XY,
Angle `draft`. For the boss, a second Draft with its neutral plane at z = 20: the cover's top face,
or an offset plane.

### Show me

[Watch Draft Analysis find the faces](script:hint-analysis) ·
[Watch the boss get its draft](script:hint-boss)

## With the Assistant

```prompt
This cover is moulded with the pull along +Z, parting line at the bottom. Check every side face's
draft against the parameter draft (1.5 deg) and give the faces that lack it draft = draft,
opening towards +Z: the side faces about the bottom plane, the boss about the top of the cover.
List each face's draft angle afterwards.
```

Check that it used the parameter rather than typing 1.5, and that it listed the boss: agents often
treat "side faces" as the four planar ones only.

## Format notes

- **Check kind `draft`** (provisional): `inspect.draft` only shades the view and returns no
  numbers, so the checker computes draft from `model.faces` (read-only): for a planar face,
  asin(n · pull) from its `plane_normal`; for a cone with its axis along the pull, its
  `half_angle_deg`, signed by whether its apex lies along +pull; a cylinder along the pull is 0°.
  "Side faces" are those within 45° of parallel to the pull. A numeric twin of Draft Analysis in
  SolidCraft (per-face angles, like Check Machinability's issue list) would be the better source.
- The script's `face: {…, type: cylinder}` target for the boss becomes `type: cone` once drafted.
