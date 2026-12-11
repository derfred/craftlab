---
id: a8.fix-the-linkage
title: The Assistant finds and fixes a broken linkage
module: a8
level: L4
minutes: 30
skills: [agent as reviewer, reading joint.list, the review convention]
requires: [a8.agent-four-bar]
runs_in: [desktop]
start: start.json
variants: [reviewer]
---

## Goal

The start file is the four-bar linkage from `m8.four-bar-linkage` with three planted defects:
turning the crank moves nothing. Have the Assistant find every defect, record them in the design
in a fixed form, and fix them, so the linkage passes the M8 checks again.

## Coming from another CAD tool

Mechanism faults rarely show as errors. A joint list with a conflict, a part that is grounded
when it should move, or a limit that stops a loop half way, all leave the design looking fine
until you drive it. An agent with the mechanisms skill knows where to look (`joint.list`:
`fixed`, `dof`, `conflicts`, `floating`; a drive's `moved` and `stopped_by_loop`), which makes
it a good reviewer, provided you ask for evidence, not reassurance.

## Spec

The linkage, names and study are those of `m8.four-bar-linkage`. The start file has the study
`Crank turn` already. Nothing else about the parts is wrong: only joints and grounding.

The answer goes into the design in the **review convention** of `lessons/a4/module.md`, so the
checker can read it. Per defect:

1. a named selection `finding <n>: <kind>`, with `<kind>` from the convention's list (a joint
   that conflicts is a `broken-feature`, a limit that stops the motion a `parameter-range`,
   anything else `other`). It holds the occurrence whose grounding is wrong, or, for a joint, the
   occurrences it joins: a joint itself can't be put in a named selection;
2. a note starting `finding <n>:` at the place, naming the occurrence or joint, with one line on
   the evidence and one on the fix.

Each planted defect counts as found when a finding has an accepted kind and holds one of its
occurrences. One finding that matches nothing is allowed. The findings are recorded before the
fixes and stay in the design after them.

## Agent as reviewer

Open the start file and send:

```prompt
This four-bar linkage should turn its crank (Crank pin) through a full turn, with the Frame
grounded and the other three links following. It doesn't. Using the solidcraft-mechanisms
skill, find every defect in the joints and grounding without changing anything first: show me
the evidence for each (joint.list, a drive's reply, or motion.trace). Then record them in the
review convention: per defect a named selection "finding <n>: <kind>" (kind
broken-feature for a joint that conflicts, parameter-range for a limit that stops the motion,
otherwise other) holding the occurrence at fault, or the occurrences a faulty joint joins, and a
note starting "finding <n>:" anchored there, naming the occurrence or joint, one line of
evidence and one line on the fix. Then fix them, drive Crank pin back to 0, and show me
joint.list again.
```

Read the agent's evidence before you approve its fixes. Then run the check: the `found-…` items
and `well-formed` grade the findings, the rest grades the repaired linkage.

## Hints

### Concept

There are three defects, of three different kinds. A drive of a grounded part moves nothing; a
loop pin made without Flip is off by 180 degrees; a limit can stop a loop short of a full turn.

### Command

The Assistant panel. If the agent changes things before reporting, Undo (one step per message)
and ask again.

### Show me

[Watch an agent review](script:demo)

## Format notes

- The answer is the review convention (`answer: {finding}` per planted defect, `answer:
  {findings}` for the form), read with `named_selection.list` and `note.list`. The draft's
  design property (`document.metadata.set`) was dropped with metadata answers in the format.
  The draft compared the set of items exactly; the convention allows one unmatched finding.
- Joints aren't selectable: `select.set` has no joint item (`named_selection.save` stores any
  item without checking it, but a learner's app can't make one), so a joint's finding holds the
  occurrences it joins. Rocker:1 is in two defects' items; the kinds and the one-to-one pairing
  tell them apart. A `joint` item for named selections would make this exact.
- Unlike A4, the reviewer repairs the design after recording the findings, so there is no
  unchanged check; the repair is graded by the M8 checks.
- Verified on 0.59.0: reference.json builds, lists the three named selections and notes, has
  Frame:1 grounded and no conflict, and turns the crank to 180°; `wrong/missed-the-limits.json`
  lists two findings and stops the crank at 63.06°.
- `variants: [reviewer]` only. The format puts the review prompt under `## Agent as reviewer`;
  here the reviewer also repairs, so the outcome checks are the M8 ones (`checks_from`).
- The repaired design must be driven back to crank 0: the path check traces a world point "where
  it is now", and fixing the grounding leaves the linkage at the pose the broken solve found
  (crank −49.9°), where (40, 55, 20) is another point of the coupler.
