---
id: a2.five-picks
title: Five edits by pointing
module: a2
level: L2
minutes: 25
skills: [Pick context pills, "@ picks", Attach selection, one undo step per message]
requires: [m3.l-bracket, a1.connect]
runs_in: [desktop]
start: start.json
variants: [assistant]
---

## Goal

Finish an L-bracket through the Assistant with five short messages, each naming its targets by
picking them, not by describing them. The result must be the M3 bracket exactly.

## Coming from another CAD tool

There is nothing like this in a classic CAD tool. Think of a pill as a selection that you can put
in a sentence: "make «1» as thick as «2»" is unambiguous to the agent, where "make the gusset as
thick as the plate" leaves it to search the model and guess.

## Spec

The start file is the bracket from `m3.l-bracket` with five things left undone:

1. The outside of the bend is sharp. It should be rounded concentric with the inside bend.
2. Only one of the base's two free corners is chamfered. Both should be, alike.
3. The upright's hole is Ø5. It should match the base hole (Ø6.6, the `hole_d` parameter).
4. There is one hole in the base and one in the upright, both on the +X side. Each should have a
   twin on the −X side, mirrored about the YZ plane.
5. The gusset is 3 mm thick. It should be as thick as the plate.

When all five are done the bracket is the M3 reference part: 25,065.73 mm³, four Ø6.6 holes at
x = ±18 mm. The check compares the result with that part.

## Steps

1. Open the start file and the Assistant panel. Leave **Attach selection** on.
2. For each edit, write one short message and put its targets in as pills: type `@` (or press
   **Pick context**), click the faces, edges or features in the model or the History, and click
   **OK**. Pick each thing into its own pill, so your sentence can say which is which. Examples:
   - "Round «1: Bracket · 1 edge» concentric with «2: Bend inside», using the parameters."
   - "Chamfer «1: 1 edge» the same as «2: Corners»."
   - "Make «1: Wall hole» the same diameter as «2: Base hole»."
   - "Mirror «1: Base hole · Wall hole» about «2: YZ»."
   - "Make «1: Gusset» as thick as «2: Bracket · 1 face»."
3. After each answer, hover the pills in your message to see what the agent was told, and look
   at the result. If an edit is wrong, **Undo these changes** removes the whole message's work in
   one step; say what was wrong and try again.
4. Run the check.

Write no coordinates and no sizes the model already holds. The check can't see your messages,
only the bracket; the advice below can, on the desktop.

## Hints

### Concept

A pill carries the face, edge or feature itself (its name, number, size and place), so the agent
can use it directly in its tools. Description makes the agent search; a pill doesn't.

### Command

**Pick context** in the Assistant panel, or `@` at the start of a word. **Undo these changes**
under an answer.

### Show me

[Watch one edit made with two pills](script:demo)

## With the Assistant

This lesson is the Assistant variant. What to look for in each answer: whether the agent used
the parameters (`bend_r + thickness`, `hole_d`, `thickness`) or typed the numbers. Both give the
right shape today; only the first survives the M3 change test, which the advice runs.

## Format notes

- **No by-hand variant**, and `variants: [assistant]` alone; the format assumes `by-hand` is
  always there.
- **`compare: {with: reference}`.** The result must equal the M3 reference body: the checker
  builds `reference.json` into a copy of the learner's design (or a second design),
  and runs `inspect.compare` between the two bodies (read-only on the learner's design; the copy
  is the checker's). Needs the desktop host or headless CLI; on the web it would need a second
  design in the browser.
- **Method as advice.** `when: {assistant_transcript: …}` reads the Assistant transcript
  (`assistant.read`); see `a2/module.md`. The width change test is advice too (the lesson says
  so), but an advice condition can't carry a change test's `expect`: `parameters-kept` puts it
  inside the `change` pattern, which the format doesn't define.
- **A step-by-step lesson with a spec.** Guided lessons have `## Steps`; this one also has a
  `## Spec` (the five edits). Both are needed.
