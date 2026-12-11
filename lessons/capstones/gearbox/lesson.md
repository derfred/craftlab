---
id: cap.gearbox
title: "Capstone: a small reduction gearbox"
module: cap
level: L4
minutes: 180
skills: [library gears, revolute joints, gear couplings, motion studies, interference through motion, exploded views, agent review]
requires: [m8.gear-train, m5.interference, a8.agent-four-bar]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant, reviewer]
---

## Goal

Design a single-stage gearbox: two spur gears that reduce speed 3:1 between shafts a fixed
distance apart, a housing that holds the shafts, and a motion study that proves nothing collides
through a full turn of the input. Then explode it for the manual, and have an agent review it.

## Coming from another CAD tool

The gears come from the library (Gear, Insert tab) as components with exact involute teeth; you
choose module and tooth counts. A gear coupling between two revolute joints makes one drive the
other at the ratio of their sizes. Two things trip people up. Teeth must be **phased**: with an even
tooth count, two gears inserted at the same angle meet tooth-on-tooth, so turn one by half a tooth
before you couple them. And interference has to be checked **through the motion**, not just at the
pose you modelled.

## Spec

Requirements. Module, tooth counts and housing sizes are yours.

1. A parameter `centre_distance` = 48 mm: the distance between the input and output shaft axes,
   both parallel to Z.
2. Two external spur gears, face width 10 mm, on revolute joints named `InputShaft` and
   `OutputShaft`, coupled by a gear coupling with ratio exactly −1/3 (the output turns a third as
   far, the other way). The gears' pitch circles must touch: pitch diameters adding up to
   2 × `centre_distance`.
3. A housing component, grounded, that holds both shafts and surrounds the gears.
4. A motion study named `Turn` that turns `InputShaft` through 360°.
5. Through the whole study, nothing collides: gears with each other, gears with the housing.
6. An exploded view that moves every component.
7. The **change test**: two housing parameters the spec names, `wall` (4 → 6 mm) and `gap` (2 → 3
   mm, the space between gears and housing), change together; the design rebuilds and requirement
   5 still holds.

Milestones:

| Milestone | Checks |
|---|---|
| 1. It meshes | 1, 2, 3 |
| 2. It turns clear | 4, 5 |
| 3. Manual and change | 6, 7 |
| 4. Review | the agent's review, below |

## Hints

### Concept

Pick the module first: with `centre_distance` = 48 and a 3:1 ratio, z₁ + z₂ = 96 / m and z₂ = 3·z₁,
so z₁ = 24 / m. Module 1 gives 24 and 72, 1.5 gives 16 and 48, 2 gives 12 and 36. Leave the shafts a
little smaller than the gear bores, or the shaft and gear touch all the way round and every sample
reports contact.

### Command

Gear (Insert tab) twice; Move the second by `centre_distance`; Revolute joints to the housing;
Drive Joint the output by half a tooth; Gear coupling; Motion Study; Check collisions (in the study);
Exploded View.

### Show me

[Watch the teeth being phased](script:hint-phase) · [Watch the collision check through the motion](script:hint-motion)

## With the Assistant

```prompt
Use the solidcraft-mechanisms skill. Build a 3:1 reduction: parameters centre_distance = 48 mm,
wall = 4 mm, gap = 2 mm. Library spur gears, module 1.5, 16 and 48 teeth, face width 10, backlash
0.1, bores 6 and 8. A grounded Housing component: an open box around both gears from wall and gap,
with shafts Ø5.8 and Ø7.8 at x = 0 and x = centre_distance. Revolute joints InputShaft and
OutputShaft, the output driven half a tooth (3.75°) before you add the gear coupling, ratio −1/3. A
motion study Turn with InputShaft 0 → 360° over 72 steps; run motion.interference on it with
budget_s 300 and report the result. Then an exploded view.
```

What to look for: if the agent couples the gears before phasing them, `motion.interference`
reports the pinion and wheel overlapping (about 100 mm³) from step 0. Ask it to drive the output
by half a tooth and recreate the coupling.

## Agent as reviewer

```prompt
Review this gearbox without changing it. Write your answers as parameters (unit ""): review_ratio =
the output joint's degrees per input degree, from joint.list; review_gear_gap = the smallest
distance in mm between the housing and either gear at the current pose, from inspect.clearance.
Then select the motion study if motion.interference finds any collision in it; otherwise select
nothing.
```

## Stretch

A second stage, for 9:1 overall, in the same housing; the change test then also changes the second
stage's centre distance.

## Format notes

- Requirement kinds: `gear_ratio` with `ratio` (from `joint.list` `links`: ratio, coupling
  type, the two joint names) and with `centre_distance` (pitch diameters from the gear components
  against `centre_distance`; how the checker reads a library gear's pitch diameter after insertion needs a
  command: `gear.insert` returns it, but no read-only command was found that returns it later; the
  coupling's `ra`/`rb` are tooth counts here), `motion_clear` (`motion.interference {study,
  samples, budget_s}` → `clear`), `exploded` (`explode.list`: a view whose `moves` cover every
  non-grounded occurrence).
- `motion_clear` must skip pairs inside one occurrence (`skip_within: occurrence`): the reference's
  shafts are separate bodies that pass through the housing's floor.
- 37 samples of the 72-step study took 6.6 s on 0.59.0 headless, with `budget_s: 300` (an item
  modifier, so it sits next to `motion_clear`, not in it); without a
  budget the default work budget stopped after one sample (`truncated: true`).
- The reference's housing uses the gears' tip diameters as numbers (75, 27): they are fixed by the
  chosen gears. A learner may tie them to parameters instead; nothing checks it.
- `wrong/ratio-two.json` (module 2, 16/32 teeth) also collides with the reference's housing, which
  is sized for module 1.5; it is there to fail the ratio.
