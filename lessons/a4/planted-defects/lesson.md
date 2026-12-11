---
id: a4.planted-defects
title: Three planted defects
module: a4
level: L3
minutes: 30
skills: [asking for a review, the solidcraft-checking skill, the review convention, judging an agent's findings]
requires: [a1.connect, m4.fix-fragile-design, m5.interference]
runs_in: [desktop]
start: start.json
variants: [assistant]
---

## Goal

Have the Assistant audit a motor mount that contains three planted defects and some things that
only look suspicious, and record what it finds in the design with the review convention. You learn
to ask for a review that can be checked, and to judge the answer before you hand it in.

## Coming from another CAD tool

A design review by an agent is only as good as what it actually ran. The `solidcraft-checking`
skill tells it to look for errors SolidCraft does not report: sketches with free degrees of
freedom, features that fail or warn somewhere in a parameter's range, parts that overlap. Ask it
to show the commands and their results, not just its conclusions.

## Spec

The start file is a motor mount: a plate (`Mount`) with a centre hole for the motor's pilot, an
adjustment slot with a dowel in it, a corner hole and a cable tab, and a placeholder `Motor` body
sitting on it. Its parameters state their ranges in their comments. Three things in it are wrong
in ways a change or an assembly check would expose. Other things may look odd but are fine.

The Assistant must:

1. Not change the design: no feature, parameter or body may differ from the start file.
2. Record each problem it finds with the **review convention** (module A4): a named selection
   `finding <n>: <kind>` holding the feature or body to fix, and a note starting `finding <n>:`.

You then save the design and hand it in. You may delete a finding you judge wrong before handing
in, and you may ask the Assistant to look again, but not tell it where the defects are.

The check passes when all three planted defects are found, no more than two findings match none of
them, and the design is otherwise unchanged.

## Steps

1. Open the start file. Look at it yourself for two minutes first: what would you check?
2. Send the prompt below (or your own version of it). Approve its tool calls as they come; none of
   them should change the model.
3. Read its findings: Named Selections in the browser, the notes in the view. For each, check the
   evidence it gives (a sweep result, an interference volume, a sketch's dof).
4. If it found fewer than three, ask it to continue with what it hasn't checked yet.
5. Save, and run the check.

## Hints

### Concept

Each planted defect shows up in one of three checks: a sketch's degrees of freedom, a parameter
swept to the ends of its stated range, or interference between the bodies. If the review missed
one, ask which of the three it didn't run.

### Command

The commands to ask for: `document.inspect` with `sketch_counts` (each sketch's dof),
`inspect.parameter_sweep` per parameter, `inspect.interference`. To record a finding by hand:
select the feature in the timeline, **Save Named Selection**, then **Add Note** (Inspect).

### Show me

[Watch one finding recorded by hand](script:hint-convention)

## With the Assistant

```prompt
Review this design with the solidcraft-checking skill. Don't change anything in it. Check every
sketch's degrees of freedom, sweep each parameter across the range in its comment
(inspect.parameter_sweep) and look at what fails or warns, and run inspect.interference. For each
real problem, save a named selection "finding <n>: <kind>" with the one to four features or bodies
to fix, kind one of under-constrained-sketch, fragile-reference, not-parametric, broken-feature,
interference, clearance, parameter-range, machinability, draft, thin-wall, other; and add a note
at the place whose text starts "finding <n>:", with what is wrong, the evidence, and the fix.
Don't report things that are fine: say why you ruled them out instead.
```

What to look for: each finding should cite a number it measured (a dof, the value where a sweep
warns, an overlap volume). A finding without evidence is a guess.

## Format notes

- **`variants: [assistant]` only, graded by structured answer** (the format's `reviewer` variant
  assumes a by-hand lesson underneath). The review convention is defined once in
  `lessons/a4/module.md`; A9 and the capstones should point there rather than copy it.
- **Check kinds `answer: {finding}`, `answer: {findings}`, `unchanged`.** The checker reads
  `named_selection.list`, `note.list`, `document.inspect` (`timeline: summary`) and
  `inspect.measure`, all read-only. Matching: a finding is `finding <n>: <kind>` by the regular
  expression `^finding (\d+): ([a-z-]+)$`; an item is a feature by id (`{type: feature, id}`) or a
  body by name (`{type: body, name}`); a defect is found when some finding has an accepted kind
  and shares an item with the defect's `items_any`; findings and defects are paired one to one.
  `unchanged: {from: start}` compares parameter names and expressions, the timeline's ids, names,
  types and suppression, and the shape, against the built start file; `same-volumes` checks each
  body's volume (0.01 %) as its own item (one kind per item).
- **Feature ids are part of the answer**, so the start file's ids must never change once the
  lesson is published (the nightly run should assert them: TabSketch 6, Tab 7, CornerHole 5,
  PilotHole 2, MotorPilot 9).
- **Named selections can't hold a sketch's curves from outside the sketch.** The convention takes
  the sketch feature, which is what a fix starts from anyway.
- **Relation to the `reviewer` variant**: this lesson is a review on its own (the design is a given
  start file, not the learner's work), so it has no `## Agent as reviewer` section. Lessons with a
  `reviewer` variant (m4.fix-fragile-design) use the same convention on their own start files.
- **`assistant: {send: prompt:0}`** in script.yaml (provisional): the first ` ```prompt ` block of
  lesson.md, so the recorded prompt and the page's prompt can't drift apart.
- **Steps in an assistant-only lesson**: the format reserves `## Steps` for guided lessons; this is
  one, since the learner's job is to run and judge the review.
- **An alternative was considered**: SolidCraft's Review mode markups (`markup.add` with a
  `feature` anchor) are made for exactly this, but they are saved in a set beside the design, not
  in it, so a handed-in `.sc` doesn't carry them. If the format allows handing in a folder, markups
  would be the better convention.
