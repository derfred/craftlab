---
id: a8.fix-the-linkage
title: The Assistant finds and fixes a broken linkage
module: a8
level: L4
minutes: 30
skills: [agent as reviewer, reading joint.list, structured answers in the design]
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

The answer goes into the design as a design property under the key `org.craftlab.review`, so
the checker can read it:

```json
{"defects": [
  {"item": "<occurrence or joint name>", "kind": "grounding | flip | limits | origin | type", "note": "<one line>"}
]}
```

One entry per defect. `item` names the occurrence whose grounding is wrong, or the joint that is
wrong. The check compares the set of `item`s with the planted defects; `kind` and `note` are
shown to you but not graded.

## Agent as reviewer

Open the start file and send:

```prompt
This four-bar linkage should turn its crank (Crank pin) through a full turn, with the Frame
grounded and the other three links following. It doesn't. Using the solidcraft-mechanisms
skill, find every defect in the joints and grounding without changing anything first: show me
the evidence for each (joint.list, a drive's reply, or motion.trace). Then record them with
document.metadata.set under the key org.craftlab.review as
{"defects": [{"item", "kind", "note"}]}, one entry per defect, item being the occurrence or
joint name. Then fix them, drive Crank pin back to 0, and show me joint.list again.
```

Read the agent's evidence before you approve its fixes. Then run the check: `answer` grades the
list, the rest grades the repaired linkage.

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

- The structured answer is a design property (`document.metadata.set` with a reverse-DNS key),
  which saves with the design and which the checker reads with `document.metadata`. Check kind
  `metadata_answer` is new; it compares a list field's `item` values as a set.
- `variants: [reviewer]` only. The format puts the review prompt under `## Agent as reviewer`;
  here the reviewer also repairs, so the outcome checks are the M8 ones (`checks_from`).
- The repaired design must be driven back to crank 0: the path check traces a world point "where
  it is now", and fixing the grounding leaves the linkage at the pose the broken solve found
  (crank −49.9°), where (40, 55, 20) is another point of the coupler.
