---
id: m10.step-finish
title: Finish an imported STEP part
module: m10
level: L3
minutes: 25
skills: [STEP import, the Import feature, parametric features on a dumb solid]
requires: [m3.l-bracket, m2.parametric-plate]
runs_in: [web, desktop]
start: file:start.step
variants: [by-hand, assistant, reviewer]
---

## Goal

Open a supplier's housing blank, delivered as a STEP file, and finish it with a bore and four
mounting holes that follow your own parameters. The imported solid can't change; everything you add
can.

## Coming from another CAD tool

A STEP body comes in as one **Import** feature at the top of the History: no sketches, no
dimensions, just faces you can pick. Features after it work as on any body, and a hole placed with
an expression follows its parameter as usual. IGES files and Rhino `.3dm` files import the same
way. What you can't do is change the blank's own sizes, so put no parameter on them: a change test
on the blank would only test the import.

## Spec

The start file, `start.step`, is an 80 × 50 × 12 mm block centred on the origin in X and Y, standing
on Z = 0, with a Ø30 mm boss 8 mm high on top (overall height 20 mm). Add:

- a through bore of `bore_d` down the boss's axis;
- four through holes of `hole_d`, their centres `inset` from the block's long and short edges.

| Parameter | Value | Drives |
|---|---|---|
| `bore_d` | 16 mm | the bore's diameter |
| `hole_d` | 5.5 mm | the corner holes' diameter |
| `inset` | 8 mm | each corner hole's distance from both edges at its corner |

Keep the Import feature: don't rebuild the blank. The check changes `bore_d` to 20 mm and `inset`
to 10 mm on a copy and expects the holes to follow.

(Spec drawing not drawn yet: a top view of the block with the four hole centres dimensioned
`inset` from the edges, and a section through the boss showing the bore.)

## Hints

### Concept

The blank's size is fixed, so write the positions against its known half-sizes: a corner hole sits
at `40 mm - inset` and `25 mm - inset` from the centre. Make one hole and pattern it, so a single
`inset` moves all four.

### Command

Open the STEP file with Open (or drop it on the window). Hole on the top of the boss for the bore,
Hole on the block's top face for one corner hole, then Rectangular Pattern with expression spacing
(`80 mm - 2*inset`).

### Show me

[Watch the STEP file being opened](script:hint-open) · [Watch a corner hole placed with expressions](script:hint-corner)

## With the Assistant

```prompt
The open design is an imported STEP blank: an 80 × 50 × 12 mm block with a Ø30 mm boss on top,
centred on the origin. Keep the Import feature. Add the parameters bore_d = 16 mm, hole_d = 5.5 mm
and inset = 8 mm. Drill a through bore of bore_d down the boss's axis, and four through holes of
hole_d whose centres are inset from the block's edges, as one hole and a rectangular pattern. Every
position must be an expression of inset.
```

Look at the History afterwards. An agent sometimes rebuilds the blank with Box and Cylinder before
adding the holes: the shape passes, but the Import check fails. Ask it to keep the Import instead.

## Agent as reviewer

Finish the part yourself, then ask the Assistant to audit it:

```prompt
Check this design for positions written as plain numbers where a parameter should drive them, and
for holes that don't go through. Select every feature you find a problem in, and say why in one
line each. Don't change anything.
```

The review is graded by what the agent selects (see check.yaml, `variants.reviewer`): on your own
correct design it should select nothing. Try it on a deliberately wrong copy too (type `32` into a
corner hole's position) and see whether it selects that hole.

## Stretch

Add a 1 mm chamfer to the bore's top edge and check that it survives `bore_d` = 20 mm.

## Format notes

- `start: file:start.step` is provisional: the start is a foreign file opened as is, not a command
  script built into a `.sc`. The "open the start file" action opens it with Open, so the learner
  sees the Import feature appear. `fixtures/start-source.json` is the script that wrote
  `start.step` (`solidcraft-cli run fixtures/start-source.json --out start.step`); the nightly run
  could regenerate it, but a STEP file from a past build is the more honest fixture, since learners
  import files that SolidCraft didn't write. Proposal: a `fixtures:` front-matter list naming each
  generated file and the command that makes it.
- Check kind `cylinders`: round faces by diameter, axis and centre, from
  `model.faces` (`cylinder: {origin, axis, radius}`). Volume can't tell whether the holes moved.
- `history: {count: {type: BaseFeature, equals: 1}}`: the number of timeline features of a type
  (`BaseFeature` for an Import), from the eval timeline. A history check, since here the history
  is the outcome.
- `variants.reviewer.checks` uses `answer: {selection: …}`: the feature names the Assistant left
  selected, read with `selection.get`. On the reference it must be empty.
- The reference and wrong scripts run on top of the start: `solidcraft-cli eval reference.json --in
  start.step`. Change tests need a saved design (`run … --in start.step --save x.sc`, then `eval
  x.sc --param …`), because `--param` on a script replays its literal picks.
