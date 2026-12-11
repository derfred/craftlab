---
id: a3.custom-instructions
title: Instructions that make the agent build for change
module: a3
level: L2
minutes: 25
skills: [Custom instructions, prompting from a spec, checking an agent's result]
requires: [m2.parametric-plate, a1.connect]
runs_in: [desktop]
start: blank
variants: [assistant]
---

## Goal

Write Custom instructions that make the Assistant drive a design from named parameters, without
saying so in each prompt. Prove them on the plate from m2.parametric-plate: the prompt below
gives only the shape and the names, and the result must pass the plate's change tests.

## Coming from another CAD tool

No equivalent; the nearest is a company modelling standard you hand to a new colleague. Custom
instructions are that standard for the agent: text it reads at the start of every chat, before
your first message.

## Spec

The plate of m2.parametric-plate: 60 × 40 × 8 mm, a 12 mm through hole in the centre, on the
parameters `width`, `depth`, `thickness` and `hole_d`, corner on the origin. The check is that
lesson's check, plus a comparison with its reference after `width` changes, which catches a hole
that stayed at X = 30.

Your Custom instructions must not mention this plate, its sizes or its parameter names: they
are for every design.

## Steps

1. Open Preferences › Assistant. Write your Custom instructions in **Custom instructions**. A
   starting point, to make your own:

   > Every size and position in a design comes from named user parameters. Use the names the
   > request gives. Write positions as expressions of those parameters (`width / 2`), never as
   > numbers you have worked out. Name each feature after what it makes. Before you finish,
   > change one parameter with check_parameters and say whether the design followed.

2. Start a **New chat**; instructions apply from the next chat, not the running one.
3. Send the prompt below, unchanged. It says nothing about expressions on purpose.
4. Run the check. If a change test fails, improve the instructions (not the prompt), start a
   new chat, undo the agent's work and try again.

```prompt
Build a plate 60 × 40 × 8 mm with its corner on the origin and a 12 mm through hole in its
centre. Parameters: width = 60 mm, depth = 40 mm, thickness = 8 mm, hole_d = 12 mm.
```

## Hints

### Concept

The agent follows the prompt literally: "a hole in the centre" is a point, (30, 20). Nothing in
the prompt says the centre must stay the centre. Instructions that state a rule ("positions are
expressions") work better than instructions that list cases.

### Command

Preferences › Assistant › Custom instructions; **New chat** in the Assistant panel.

### Show me

[Watch the instructions being written and a new chat started](script:demo)

## With the Assistant

The lesson is the Assistant task. What to look for: four parameters, and in the History the
Hole's position written as `width / 2` and `depth / 2` (open the feature to see it). An agent
following the suggested instructions also reports its own parameter test at the end; compare
its report with the check.

## Stretch

Make the instructions shorter until they stop working. The shortest set that still passes is
the one worth keeping.

## Format notes

- `include: m2.parametric-plate` (provisional) takes that lesson's checks, reference and
  fixtures; this check.yaml adds one item (`wider-in-place`) and its own wrong fixture. The
  nightly run must evaluate included checks against the included lesson's reference.
- The plate's own `wider` check grades the volume only, which a hole left at X = 30 passes
  (verified: `wrong/typed-position.json` measures 24,695.22 mm³ at `width` = 80 mm, the target).
  Its advice "the volume is off" is therefore wrong. This lesson adds `wider-in-place` with
  `same_as_reference`; m2.parametric-plate should take the same fix (not changed here, it is the
  worked example).
- New check kind `self_assessed`: a statement the learner ticks. Used for "my instructions don't
  name this plate", which the checker cannot read: Custom instructions are not exposed through
  `ui.prefs` or any read-only method (checked in SolidCraft's control-protocol.md). Proposal
  upstream: a read-only `assistant.instructions` that reports whether instructions are set and
  their length, not their text.
