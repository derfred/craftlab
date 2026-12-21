---
id: m4.fix-fragile-design
title: Fix the fragile design
module: m4
level: L3
minutes: 35
skills: [reading timeline errors, the change test, positions as expressions, re-dimensioning a sketch, Parameter Sweep]
requires: [m2.parametric-plate, m4.dependents]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant, reviewer]
---

## Goal

Repair a sensor plate that looks right but breaks when its parameters change, until it passes
three change tests. You learn to find a fragile feature from the error it leaves, and to tie
positions to parameters instead of to where they happen to be.

## Coming from another CAD tool

You have met this design before, in someone else's files: everything is in the right place at the
default values, and nothing follows a change. Two signs to look for here. A sketch whose icon has
the under-constrained colour has free geometry that stays wherever it was drawn. A hole placed by
typed coordinates stays at those coordinates. Neither shows an error until a change moves the part
out from under it, and then only some of them do.

## Spec

The start file is a 80 × 50 × 6 mm plate (`length`, `width`, `thickness`) with a pocket, a rounded
rim and two holes. It is correct at these values. Make it follow its parameters:

- **Pocket:** 30 × 20 mm, centred on the plate. Its floor is always 3 mm thick, so its depth is
  `thickness − 3 mm`. The top edge of the pocket keeps its 1 mm round.
- **Holes:** two 8 mm through holes on the plate's centre line across the width, 10 mm in from
  each end.

| Parameter | Value | Range | Drives |
|---|---|---|---|
| `length` | 80 mm | 60–140 mm | plate length; the pocket stays centred, the right hole stays 10 mm from the end |
| `width` | 50 mm | 30–70 mm | plate width; pocket and holes stay on the centre line |
| `thickness` | 6 mm | 5–12 mm | plate thickness; the pocket floor stays 3 mm |

The check builds a copy of your design at `length` = 120 mm, at `width` = 30 mm and at
`thickness` = 10 mm, and expects each to rebuild without errors, with the right volume and the
pocket and holes in the right place (it checks the centre of mass, which moves when they don't).
Try the changes yourself first: one of them fails loudly, the other two are silent.

Don't rename the parameters. Feature names don't matter.

## Hints

### Concept

Run the change test yourself before fixing anything: Change Parameters, set `width` to 30 mm,
and read the timeline. A red feature tells you which pick was lost, but the cause is usually an
earlier feature that didn't move. Then look for the silent ones: which features use typed numbers
where the spec says "centred" or "10 mm from the end"? Put the values back after each try.

### Command

Edit the pocket's sketch and dimension its rectangle: its width and height, and one corner from
the sketch origin as `length / 2 - 15 mm` and `width / 2 - 10 mm` (or draw a centre rectangle
and dimension its centre point as `length / 2`, `width / 2`). Edit the Pocket extrude: depth `thickness - 3 mm`.
Edit each Hole: pick an end edge and the front edge as its References, Distance 1 `10 mm` and Distance 2 `width / 2`, so it follows the plate.
**Parameter Sweep** (Inspect) tries a parameter across its range on a copy and lists what fails
at each value, without changing your design.

### Show me

[Watch the change test find the broken pick](script:hint-diagnose) ·
[Watch the pocket sketch being tied to the parameters](script:hint-pocket) ·
[Watch a hole's position become expressions](script:hint-holes)

## With the Assistant

Ask the Assistant to repair the design, and give it the spec rather than the fix: the point is to
see whether it finds the silent problems as well as the loud one.

```prompt
This design must follow its parameters length, width and thickness over the ranges in their
comments: the pocket (30 × 20 mm) stays centred with a 3 mm floor, the two 8 mm holes stay on the
centre line 10 mm from each end. Find every feature that doesn't follow, using
inspect.parameter_variants or a parameter sweep, fix them by editing the features (keep the
parameters' names), and show me the sweep afterwards.
```

Look at what it ran. An agent that only fixes the feature named in the error (the rim fillet) has
fixed the symptom: the check's `length` test will still fail on the centre of mass.

## Agent as reviewer

Open the start file again (not your repaired one) and ask the Assistant to review it without
fixing anything, recording what it finds with the review convention from module A4.

```prompt
Review this design for the solidcraft-checking problems: features that don't follow the
parameters over the ranges in their comments, under-constrained sketches, picks that break.
Don't change the design. Record each problem as a named selection "finding <n>: <kind>" holding
the feature to fix, and a note starting "finding <n>:" with what is wrong and the fix.
```

The review is graded against the three planted problems: the pocket sketch (free, so the pocket
doesn't stay centred and the rim fillet's edge is lost at `width` 30), the pocket depth (a number,
not `thickness − 3 mm`) and the holes (typed coordinates).

## Stretch

Add a parameter `pocket_l` (30 mm) for the pocket's length, and keep at least 4 mm of material
between each hole's edge and the pocket for every `length` in range. Hint: `length` 60 mm is
where it gets tight.

## Format notes

- **Check kind `center_of_mass`**: a body's or the total's centre of mass, with
  `null` for an axis that isn't checked. The silent failures here (pocket and holes staying put)
  don't change the volume, so a change test needs a position check. `inspect.compare` against the
  reference rebuilt at the same values would also do it; the centre of mass is cheaper and comes
  with `eval`.
- **`advice.when: {sketch_dof_above: 0}`**: eval reports each sketch's `dof`.
- **Reviewer variant**: graded with `variants.reviewer` using the A4 review convention
  (`answer: {finding}` items). Feature ids in the start file are stable because start.json is built the same
  way every time; the check names them by id and by name.
- **reference.json is a clean build**, not "start.json plus edits". A learner's repaired file has
  the start's feature ids and names; nothing in check.yaml depends on how it was repaired.
  `right/edited-start.json` is the start repaired with `sketch.edit` and `timeline.edit`, as a
  learner would, and must pass too. Proposal: a `right/` folder for extra passing fixtures,
  listed in `fixtures` like `wrong/`.
- **Reviewer fixtures** live in `reviewer/` (provisional), listed under `variants.reviewer.fixtures`.
- **Ranges in parameter comments**: the start file's comments state each parameter's range; the
  stretch and the reviewer variant rely on them. The format has no field for a parameter's range;
  see a4.parameter-ranges for a proposal.
