---
id: m8.hinged-lid
title: A box with a hinged lid
module: m8
level: L3
minutes: 30
skills: [components from bodies, grounding, revolute joint, joint limits, driving a joint, exploded view]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Turn two bodies into a two-part assembly: an open box and a lid on a hinge that opens from 0 to
110 degrees. You learn the minimum every mechanism needs: components, a grounded part, one joint
with limits, and an exploded view.

## Coming from another CAD tool

You may be used to inserting part files into an assembly file. Here both parts can be modelled
in one design and then moved into components. The hinge is one revolute joint, not a pair of
mates. Its origins are a point and an axis on each part; because the lid already sits where it
belongs, give both origins the same point and axis and turn on **Flip**, or the lid turns half a
turn about the axis when it is joined.

## Spec

A box 80 × 60 × 30 mm (x × y × z), its top face removed by a 3 mm shell, standing on the XY
plane with one corner at the origin. A lid 80 × 60 × 5 mm sits on it, from z = 30 to 35. The
hinge runs along the back top edge: the line through (0, 60, 30) along X.

| Item | Name | Notes |
|---|---|---|
| Component | `Base` | the shelled box; grounded |
| Component | `Lid` | the lid plate |
| Joint | `Hinge` | revolute, axis along the back top edge; 0 = closed, positive opens the lid; limits 0 to 110 deg |
| Exploded view | any name | the lid lifted clear of the box |

The check opens the hinge on a copy of your design: at 90 degrees the lid's front bottom corner
(0, 0, 35 when closed) must be at (0, 65, 90), and asked for 150 degrees the lid must stop at its
110-degree limit.

## Hints

### Concept

Model both bodies first, then make a component for each and move the body into it. Ground the
box. A revolute joint needs one origin on each part: pick the same point on the hinge line on
both, with the axis along X. If the lid opens downwards into the box, the axis points the
other way: reverse it, or give the limits as −110 to 0 and say so to yourself.

### Command

Assemble › New Component with the body picked (it moves into it). Select the occurrence, then
Ground.
Assemble › Joint, type Revolute, Flip on, then Limits. Drag the lid in the viewport or use
Drive Joints to test it. Assemble › Exploded View.

### Show me

[Watch the bodies become components](script:hint-components) ·
[Watch the hinge being made](script:hint-hinge)

## With the Assistant

```prompt
The design has two bodies, Box (an open box 80 × 60 × 30 mm) and Lid plate (80 × 60 × 5 mm on
top of it). Put each into its own component, Base and Lid, and ground Base. Add a revolute joint
named Hinge along the back top edge, the line through (0, 60, 30) along X, so that positive
values open the lid, with limits 0 to 110 degrees. Then make an exploded view with the lid
lifted 40 mm.
```

Watch for two things in the result: whether the agent used Flip (if not, the lid has turned
over: check `lid-pose`), and whether positive values open the lid upwards (`open-90`).

## Stretch

Add a second lid on the front edge that opens the other way, and link it to the first with a
motion link of ratio −1 so both open together.

## Format notes

- `runs_in` lists `web`: joints and traces are engine commands the browser API runs. Whether the
  web app's Assemble tab offers every dialog used here is unconfirmed.
- The check kinds `components`, `grounded`, `joints`, `trace` and `exploded` are new; the lid's
  pose is a placed `bbox` with `body: {occurrence: "Lid:1"}`. See check.yaml.
- Start state "two loose bodies" would make the lesson shorter, but the format's `start` offers
  only blank or a start.json. A start.json that builds the two bodies would do; the lesson keeps
  `blank` because modelling the box is quick at this level.
