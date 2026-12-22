---
id: m4.dependents
title: Remove a feature without breaking the rest
module: m4
level: L2
minutes: 20
skills: [Feature Dependents, moving a sketch to another face, deleting a feature and what goes with it]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Take a boss off a plate but keep the hole that was drilled from the boss's top. You learn to ask
what depends on a feature before you delete it, and to move a sketch to another face so its
feature survives.

## Coming from another CAD tool

**Delete** on a feature's right-click menu first lists what would fail without it (Delete
Feature), and you can still Cancel; **Inspect › History › Dependents** asks the same of the
selected feature. A sketch made on a face depends on the feature that made the face. **Redefine
Sketch Plane** moves it to another face or plane and keeps its curves and dimensions; the sketch
is then independent of the old face.

## Spec

The start file is a plate 80 × 50 × 6 mm with a boss (Ø16, 10 mm tall) at x = `length − 20 mm`,
a round at the boss's foot, and a 6 mm bore drilled from the top of the boss through the plate.
The boss is no longer wanted:

- Remove the boss and its round.
- Keep the 6 mm hole, through the plate, at the same place: `length − 20 mm` from the left end,
  centred across the width.

| Parameter | Value | Drives |
|---|---|---|
| `length` | 80 mm | plate length; the hole stays 20 mm from the right end |
| `width` | 50 mm | plate width; the hole stays centred |
| `thickness` | 6 mm | plate thickness; the hole stays through |

The check builds your design at `length` = 100 mm and at `thickness` = 10 mm.

## Hints

### Concept

Before deleting the boss, ask what uses it. The bore's sketch sits on the boss's top face, so the
bore would go with the boss. Move the sketch to the plate's top face first; then nothing depends
on the boss but its own round.

### Command

Right-click Boss in the History, **Delete**: read what would fail, then **Cancel**. Then right-click BoreSketch,
**Redefine Sketch Plane**, and pick the plate's top face. Then select Boss and BossFillet and
delete them.

### Show me

[Watch Delete list the dependents](script:hint-dependents) ·
[Watch the sketch move to the plate's face](script:hint-redefine)

## With the Assistant

```prompt
Remove the boss and its fillet from this plate, but keep the 6 mm bore through the plate at the
same position. Before deleting anything, check timeline.dependents for Boss and tell me what
depends on it. Keep the bore following length, width and thickness.
```

A good answer names BossFillet, BoreSketch and Bore from the dependents list and moves the sketch
(`sketch.redefine`) before deleting. An agent that deletes first and then draws a new hole with
numbers passes today and fails the change tests.

## Format notes

- **`history: {absent: […]}`**: no feature with these names, or with these
  start-file ids. The example format had `feature_absent` only as an advice condition.
