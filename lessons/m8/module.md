---
id: m8
title: Assemblies and motion
level: L3–L4
lessons:
  - hinged-lid
  - four-bar-linkage
  - gear-train
  - cam-follower
  - vise-contact
  - robot-arm-urdf
---

An assembly in SolidCraft is a set of components placed by joints. This module builds six small
mechanisms, each graded by how it moves rather than only by its shape: the checker turns the
driving joint on a copy of your design and compares what the other parts do with numbers worked
out by hand.

Topics: components and grounding, joints and their limits, driving joints, closed loops, gear,
screw and cam couplings, contact sets, motion studies with traced and plotted paths, exploded
views, joint dynamics, URDF export.

## Coming from another CAD tool

The model is the one you know from history-based assembly tools, with three differences worth
learning first:

- **Bodies first, components second.** You can model every part in one design and then move the
  bodies into components (Assemble › New Component, then Move Bodies). Each component is placed
  once or more; each placement is an *occurrence*, named `<component>:<n>`.
- **One joint does the job of several mates.** A joint takes an origin on each part (a point and
  an axis) and a type (rigid, revolute, slider, cylindrical, pin-slot, planar, ball). Where you
  would stack a concentric and a coincident mate elsewhere, here one revolute joint is enough.
  Where two parts already sit where they belong, give both origins the same point and turn on
  **Flip**, or use an as-built joint; otherwise the second part turns half a turn.
- **Couplings are motion links.** Gears, rack and pinion, screws and cams are links between two
  joints with a ratio worked out from radii, pitch or a cam outline. You drive the first joint
  only; the second follows.

Motion studies key joint values over steps; traces and plots read the result without changing
the design, which is also how the checker grades you.

## MVP

`hinged-lid` and `four-bar-linkage` are the minimum: they cover components, grounding, a
revolute joint with limits, a closed loop and a traced path. `gear-train` is the next most
useful. The A8 agent lessons reuse `four-bar-linkage`.

## Runs in

Every lesson needs the Assemble tab, motion studies and traces. The browser API runs the same
commands, so the checks can run in the web app; whether the web build's Assemble workspace is
complete enough for learners has not been confirmed, so the lessons say `runs_in: [desktop]`
except `hinged-lid`, which is listed for both (see each lesson's Format notes).
