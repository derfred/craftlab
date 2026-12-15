---
id: a1.explain-and-undo
title: Let the agent explain a design, then undo its change
module: a1
level: L1
minutes: 20
skills: [Attach view, reading an agent's explanation, the changes card, one undo step per message]
requires: [a1.connect]
runs_in: [desktop]
start: sample:Sample Plate
variants: [assistant]
---

## Goal

Have the agent explain how the Sample Plate is built, let it make one change, then take that
change back so cleanly that the design is exactly the sample again. This is the habit that makes
agent work safe: every message is one undo step.

## Spec

Start from the Sample Plate. At the end:

- the conversation holds an explanation of the design (your first message) and one change the
  agent made (your second message);
- that change has been undone with **Undo these changes** (or Undo, once);
- the design is the Sample Plate again: the same History, the same feature values, the same
  volume. Rolling the History back, suppressing or deleting features doesn't count: the check
  compares the whole History with the sample's.

## Steps

1. Open the Sample Plate and the Assistant (Ctrl+Shift+A). Start a **New chat** if the panel
   holds an old one.
2. Tick **Attach view** under the message box, so the agent gets a picture of what you see.
3. Send the first prompt. Read the answer against the History: does every step it names exist,
   in that order? Does it notice the holes and the boss don't follow `width`?

```prompt
Explain how this design is built, step by step, in the order of its History: what each sketch
and feature does and which parameters drive it. Don't change anything.
```

4. Send the second prompt. When the turn ends, the conversation shows a card: *N changes, one
   undo step*. Click **Show in model** to see which features it touched.

```prompt
Make the boss 20 mm tall instead of 14 mm.
```

5. Look at the part: the bore no longer goes through, because its sketch sits at the old height.
   Agents rarely mention that.
6. Click **Undo these changes** on the card. The boss is 14 mm again.
7. Run the check.

## Hints

### Concept

Undo takes back the agent's whole message, however many commands it ran. Rolling the History
back or suppressing a feature hides a change but keeps it in the design; the check sees the
difference.

### Command

The changes card's **Undo these changes**, or Undo in the title bar (Ctrl+Z) once, straight after
the agent's turn.

### Show me

[Watch the explanation, the change and the undo](script:demo)

## With the Assistant

This lesson is the Assistant variant: the prompts are in steps 3 and 4.

## Format notes

- How a read-only check verifies a clean undo, tried on 0.59.0 with a script that builds the
  sample, edits the Boss, adds a chamfer and undoes twice:
  - `document.revision` can't do it: its `revision` comes "from one counter for the whole run,
    so it never repeats", so the undone design has a new number, and `document_id` is new for
    each session. `document.inspect`'s `revision` counts changes and only grows (24 for the
    sample, 28 after the edit, chamfer and two undos).
  - `timeline.export_script` (no `path`: it only returns the script) gives the same 12 commands for
    the undone design as for the sample. That is `unchanged: {from: start, compare: [script]}`: the start
    design's exported script, made at build time, against the learner's. Compare
    `script.commands` only: `script.about.design` is the design's name (the file's stem for a
    saved design), so two identical designs saved under different names differ there.
  - Volume and the timeline's names catch less: wrong/suppressed-not-undone.json has the sample's
    volume to the hundredth. Checked on all four fixtures by running `timeline.export_script` on
    each saved design: the reference matches the sample, the three wrong ones don't.
  - `document.inspect` shows `redo: 2` after the undo and `redo: 0` for a design rebuilt by hand,
    and `assistant.read` lists each turn's `changes` with `undone`. Both are used below: `history:
    {redo: 0}` as an advice condition, `assistant_transcript` for the changes.
- The explanation itself is not graded (no model as judge); `self_check` asks the learner whether
  it matched the History.
- Fixtures can only be command scripts, so the transcript checks (`agent-changed`, `undone`)
  have no fixture. A fixture format for app state (a recorded `assistant.read` reply) would let
  the nightly run test them.
